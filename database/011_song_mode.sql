-- 011_song_mode.sql
-- Song guessing mode tables, RPCs, and 5-stage streak support.

begin;

-- Allow 'song' in active_games and player_streaks.
alter table public.active_games
    drop constraint if exists active_games_mode_check,
    add constraint active_games_mode_check
        check (mode = any (array['infinite'::text, 'hangul'::text, 'classic'::text, 'song'::text]));

alter table public.player_streaks
    drop constraint if exists player_streaks_mode_check,
    add constraint player_streaks_mode_check
        check (mode = any (array['daily'::text, 'infinite'::text, 'hangul'::text, 'classic'::text, 'song'::text]));

create table public.song_dailies (
    id         bigint generated always as identity primary key,
    track_id   bigint not null references public.music_tracks (id),
    play_date  date   not null unique,
    created_at timestamptz not null default now()
);

create table public.song_secrets (
    user_id       uuid not null references auth.users (id) on delete cascade,
    difficulty    text not null check (difficulty in ('daily', 'infinite')),
    track_id      bigint not null references public.music_tracks (id),
    next_track_id bigint references public.music_tracks (id),
    primary key (user_id, difficulty)
);

create table public.song_results (
    id           bigint generated always as identity primary key,
    user_id      uuid references auth.users (id) on delete set null,
    track_id     bigint not null references public.music_tracks (id),
    mode         text not null check (mode in ('daily', 'infinite')),
    daily_id     bigint references public.song_dailies (id),
    solved_stage smallint check (solved_stage between 1 and 5),
    completed_at timestamptz not null default now()
);

alter table public.song_dailies enable row level security;
alter table public.song_secrets enable row level security;
alter table public.song_results enable row level security;

create policy "players read own song results"
    on public.song_results
    for select
    to authenticated
    using (user_id = auth.uid());

create unique index song_results_daily_once
    on public.song_results (user_id, daily_id)
    where daily_id is not null;

create index song_results_user_idx
    on public.song_results (user_id, completed_at desc);

-- Update streak functions for 5-stage Song daily mode (Visual & Classic unchanged).
create or replace function public.apply_player_streak(
    p_user uuid,
    p_mode text,
    p_difficulty text,
    p_image_mode text,
    p_won boolean,
    p_guess_count integer,
    p_play_date date default null::date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_row public.player_streaks%rowtype;
    v_today date := coalesce(p_play_date, public.amsterdam_today());
    v_dist jsonb;
    v_key text;
    v_calendar boolean := p_mode = 'daily'
        or (p_mode in ('classic', 'song') and coalesce(p_difficulty, '') = 'daily');
begin
    insert into public.player_streaks (user_id, mode, difficulty, image_mode, leaderboard_eligible)
    values (p_user, p_mode, coalesce(p_difficulty, ''), coalesce(p_image_mode, ''), true)
    on conflict (user_id, mode, difficulty, image_mode) do update set leaderboard_eligible = true
    returning * into v_row;

    select * into v_row from public.player_streaks
    where user_id = p_user
      and mode = p_mode
      and difficulty = coalesce(p_difficulty, '')
      and image_mode = coalesce(p_image_mode, '');

    if v_calendar and v_row.last_played_on >= v_today then
        return jsonb_build_object(
            'current_streak', v_row.current_streak,
            'max_streak', v_row.max_streak,
            'total_games', v_row.total_games,
            'total_wins', v_row.total_wins,
            'win_guesses', v_row.win_guesses,
            'guess_distribution', v_row.guess_distribution,
            'last_played_on', v_row.last_played_on
        );
    end if;

    v_dist := v_row.guess_distribution;
    if p_won then
        if v_calendar and v_row.last_played_on = (v_today - 1) then
            v_row.current_streak := v_row.current_streak + 1;
        elsif v_calendar then
            v_row.current_streak := 1;
        else
            v_row.current_streak := v_row.current_streak + 1;
        end if;
        v_row.total_wins := v_row.total_wins + 1;
        if p_mode in ('classic', 'song') and coalesce(p_guess_count, 0) > 0 then
            v_row.win_guesses := v_row.win_guesses + p_guess_count;
        end if;
        if (p_mode = 'daily' and p_guess_count between 1 and 6)
           or (p_mode = 'song' and coalesce(p_difficulty, '') = 'daily' and p_guess_count between 1 and 5) then
            v_key := p_guess_count::text;
            v_dist := v_dist || jsonb_build_object(v_key, coalesce((v_dist->>v_key)::int, 0) + 1);
        end if;
    else
        v_row.current_streak := 0;
    end if;

    v_row.total_games := v_row.total_games + 1;
    v_row.max_streak := greatest(v_row.max_streak, v_row.current_streak);
    if v_calendar then v_row.last_played_on := v_today; end if;

    update public.player_streaks
    set
        current_streak = v_row.current_streak,
        max_streak = v_row.max_streak,
        total_games = v_row.total_games,
        total_wins = v_row.total_wins,
        win_guesses = v_row.win_guesses,
        guess_distribution = v_dist,
        last_played_on = v_row.last_played_on,
        leaderboard_eligible = true,
        updated_at = now()
    where user_id = p_user
      and mode = p_mode
      and difficulty = coalesce(p_difficulty, '')
      and image_mode = coalesce(p_image_mode, '');

    return jsonb_build_object(
        'current_streak', v_row.current_streak,
        'max_streak', v_row.max_streak,
        'total_games', v_row.total_games,
        'total_wins', v_row.total_wins,
        'win_guesses', v_row.win_guesses,
        'guess_distribution', v_dist,
        'last_played_on', case when v_calendar then v_today else v_row.last_played_on end
    );
end;
$$;

revoke all on function public.apply_player_streak(uuid, text, text, text, boolean, integer, date) from public, anon, authenticated;

create or replace function public.apply_streak_decay(
    p_current_streak integer,
    p_last_played_on date,
    p_mode text,
    p_difficulty text
)
returns integer
language sql
stable
set search_path = public
as $$
    select case
        when p_mode = 'daily'
          or (p_mode in ('classic', 'song') and coalesce(p_difficulty, '') = 'daily')
        then case
            when p_last_played_on < public.amsterdam_today() - 1
            then 0
            else p_current_streak
        end
        else p_current_streak
    end;
$$;

-- Helper: ensure a Song daily exists for a given date (avoids tracks used in the last 90 days).
create or replace function public.ensure_song_daily(p_play_date date)
returns public.song_dailies
language plpgsql
security definer
set search_path = public
as $$
declare
    v_daily public.song_dailies%rowtype;
    v_track_id bigint;
begin
    select * into v_daily
    from public.song_dailies
    where play_date = p_play_date;

    if found then
        return v_daily;
    end if;

    select t.id into v_track_id
    from public.music_tracks t
    where t.in_song
      and t.playable
      and t.preview_url is not null
      and not exists (
          select 1
          from public.song_dailies d
          where d.track_id = t.id
            and d.play_date >= p_play_date - 90
      )
    order by random()
    limit 1;

    if v_track_id is null then
        select t.id into v_track_id
        from public.music_tracks t
        where t.in_song
          and t.playable
          and t.preview_url is not null
        order by random()
        limit 1;
    end if;

    if v_track_id is null then
        raise exception 'no_playable_song_tracks';
    end if;

    insert into public.song_dailies (track_id, play_date)
    values (v_track_id, p_play_date)
    on conflict (play_date) do nothing;

    select * into v_daily
    from public.song_dailies
    where play_date = p_play_date;

    return v_daily;
end;
$$;

revoke all on function public.ensure_song_daily(date) from public, anon, authenticated;

-- Catalogue version RPC.
create or replace function public.music_catalog_version()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
    select version from public.music_catalog_meta where id = true;
$$;

-- Song catalogue RPC (no preview_url, artwork_url, itunes_track_id, or group_name).
create or replace function public.get_song_catalog()
returns jsonb
language sql
stable
security definer
set search_path = public
as $
    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'id', t.id,
                'title', t.title,
                'artist_name', t.artist_name,
                'search_terms', t.search_terms
            )
            order by lower(t.title), lower(t.artist_name)
        ),
        '[]'::jsonb
    )
    from public.music_tracks t
    where t.in_song
      and t.playable
      and t.preview_url is not null;
$;

-- Song groups RPC (with Visual generation & category metadata).
create or replace function public.get_song_groups()
returns table (
    name text,
    song_count integer,
    gen integer,
    group_category text
)
language sql
stable
security definer
set search_path = public
as $$
    with visual_meta as (
        select
            u.group_name,
            min(u.gen)::int as gen,
            min(u.group_category) as group_category
        from public.unlimited_images u
        where nullif(btrim(u.group_name), '') is not null
        group by u.group_name
    )
    select
        coalesce(t.group_name, t.artist_name) as name,
        count(*)::int as song_count,
        vm.gen,
        vm.group_category
    from public.music_tracks t
    left join visual_meta vm on vm.group_name = t.group_name
    where t.in_song
      and t.playable
      and t.preview_url is not null
    group by coalesce(t.group_name, t.artist_name), vm.gen, vm.group_category
    order by lower(coalesce(t.group_name, t.artist_name));
$$;

-- Start an infinite Song round (promotes preloaded next_track_id if valid, picks new next_track_id).
create or replace function public.start_song_round(
    p_groups text[] default null::text[],
    p_exclude bigint[] default '{}'::bigint[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_secret public.song_secrets%rowtype;
    v_curr public.music_tracks%rowtype;
    v_next public.music_tracks%rowtype;
    v_exclude bigint[] := coalesce(p_exclude, '{}'::bigint[]);
    v_version bigint;
begin
    if v_uid is null then
        raise exception 'not_authenticated';
    end if;

    select * into v_secret
    from public.song_secrets
    where user_id = v_uid and difficulty = 'infinite';

    if found and v_secret.next_track_id is not null then
        select * into v_curr
        from public.music_tracks t
        where t.id = v_secret.next_track_id
          and t.in_song
          and t.playable
          and t.preview_url is not null
          and (
              p_groups is null
              or cardinality(p_groups) = 0
              or coalesce(t.group_name, t.artist_name) = any (p_groups)
          )
          and not (t.id = any (v_exclude));
    end if;

    if v_curr.id is null then
        select * into v_curr
        from public.music_tracks t
        where t.in_song
          and t.playable
          and t.preview_url is not null
          and (
              p_groups is null
              or cardinality(p_groups) = 0
              or coalesce(t.group_name, t.artist_name) = any (p_groups)
          )
        order by (t.id = any (v_exclude)), random()
        limit 1;
    end if;

    if v_curr.id is null then
        raise exception 'no_matching_tracks';
    end if;

    select * into v_next
    from public.music_tracks t
    where t.in_song
      and t.playable
      and t.preview_url is not null
      and t.id <> v_curr.id
      and (
          p_groups is null
          or cardinality(p_groups) = 0
          or coalesce(t.group_name, t.artist_name) = any (p_groups)
      )
    order by (t.id = any (v_exclude)), random()
    limit 1;

    insert into public.song_secrets (user_id, difficulty, track_id, next_track_id)
    values (v_uid, 'infinite', v_curr.id, v_next.id)
    on conflict (user_id, difficulty) do update
        set track_id = excluded.track_id,
            next_track_id = excluded.next_track_id;

    insert into public.active_games (user_id, mode, difficulty, image_mode, state, updated_at)
    values (
        v_uid,
        'song',
        'infinite',
        '',
        jsonb_build_object(
            'status', 'playing',
            'stage', 1,
            'guesses', '[]'::jsonb
        ),
        now()
    )
    on conflict (user_id, mode, difficulty, image_mode) do update
        set state = excluded.state,
            updated_at = now();

    select version into v_version from public.music_catalog_meta where id = true;

    return jsonb_build_object(
        'preview_url', v_curr.preview_url,
        'clip_start_ms', v_curr.clip_start_ms,
        'next', case
            when v_next.id is not null then jsonb_build_object(
                'preview_url', v_next.preview_url,
                'clip_start_ms', v_next.clip_start_ms
            )
            else null
        end,
        'catalog_version', v_version
    );
end;
$$;

-- Load today's Song daily round. Answer is only returned if the round is already finished.
create or replace function public.get_song_daily()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_today date := public.amsterdam_today();
    v_daily public.song_dailies%rowtype;
    v_track public.music_tracks%rowtype;
    v_number integer;
    v_game public.active_games%rowtype;
    v_state jsonb;
    v_status text;
    v_answer jsonb := null;
    v_version bigint;
begin
    if v_uid is null then
        raise exception 'not_authenticated';
    end if;

    v_daily := public.ensure_song_daily(v_today);

    select * into v_track
    from public.music_tracks
    where id = v_daily.track_id;

    select count(*)::int into v_number
    from public.song_dailies
    where play_date <= v_today;

    insert into public.song_secrets (user_id, difficulty, track_id, next_track_id)
    values (v_uid, 'daily', v_daily.track_id, null)
    on conflict (user_id, difficulty) do update
        set track_id = excluded.track_id;

    select * into v_game
    from public.active_games
    where user_id = v_uid
      and mode = 'song'
      and difficulty = 'daily'
      and image_mode = '';

    if found and (v_game.state->>'daily_id')::bigint = v_daily.id then
        v_state := v_game.state;
    else
        v_state := jsonb_build_object(
            'daily_id', v_daily.id,
            'play_date', v_today,
            'status', 'playing',
            'stage', 1,
            'guesses', '[]'::jsonb
        );
        insert into public.active_games (user_id, mode, difficulty, image_mode, state, updated_at)
        values (v_uid, 'song', 'daily', '', v_state, now())
        on conflict (user_id, mode, difficulty, image_mode) do update
            set state = excluded.state,
                updated_at = now();
    end if;

    v_status := coalesce(v_state->>'status', 'playing');
    if v_status in ('won', 'lost') then
        v_answer := jsonb_build_object(
            'title', v_track.title,
            'artist', v_track.artist_name,
            'artwork_url', v_track.artwork_url,
            'track_view_url', v_track.track_view_url,
            'giphy_id', v_track.giphy_id
        );
    end if;

    select version into v_version from public.music_catalog_meta where id = true;

    return jsonb_build_object(
        'daily_id', v_daily.id,
        'number', v_number,
        'preview_url', v_track.preview_url,
        'clip_start_ms', v_track.clip_start_ms,
        'end_at', ((v_daily.play_date + 1)::timestamp at time zone 'Europe/Amsterdam'),
        'server_now', now(),
        'state', v_state,
        'answer', v_answer,
        'catalog_version', v_version
    );
end;
$$;

-- Submit a guess or skip (p_guess_id = null means skip).
create or replace function public.submit_song_guess(
    p_difficulty text,
    p_guess_id bigint default null::bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_secret public.song_secrets%rowtype;
    v_answer_track public.music_tracks%rowtype;
    v_guess_track public.music_tracks%rowtype;
    v_game public.active_games%rowtype;
    v_state jsonb;
    v_status text;
    v_stage integer;
    v_guesses jsonb;
    v_entry jsonb;
    v_daily_id bigint;
    v_play_date date;
    v_streak jsonb := null;
    v_answer jsonb := null;
    v_already_guessed boolean := false;
begin
    if v_uid is null then
        raise exception 'not_authenticated';
    end if;
    if p_difficulty is null or p_difficulty not in ('daily', 'infinite') then
        raise exception 'invalid_difficulty';
    end if;

    select * into v_game
    from public.active_games
    where user_id = v_uid
      and mode = 'song'
      and difficulty = p_difficulty
      and image_mode = ''
    for update;

    if not found then
        raise exception 'no_active_round';
    end if;

    select * into v_secret
    from public.song_secrets
    where user_id = v_uid and difficulty = p_difficulty;

    if not found then
        raise exception 'no_active_secret';
    end if;

    select * into v_answer_track
    from public.music_tracks
    where id = v_secret.track_id;

    v_state := v_game.state;
    v_status := coalesce(v_state->>'status', 'playing');
    v_stage := coalesce((v_state->>'stage')::int, 1);
    v_guesses := coalesce(v_state->'guesses', '[]'::jsonb);

    if v_status in ('won', 'lost') then
        return jsonb_build_object(
            'status', v_status,
            'stage', v_stage,
            'guesses', v_guesses,
            'answer', jsonb_build_object(
                'title', v_answer_track.title,
                'artist', v_answer_track.artist_name,
                'artwork_url', v_answer_track.artwork_url,
                'track_view_url', v_answer_track.track_view_url,
                'giphy_id', v_answer_track.giphy_id
            )
        );
    end if;

    if p_guess_id is null then
        v_entry := jsonb_build_object('type', 'skip', 'stage', v_stage);
    else
        select exists (
            select 1
            from jsonb_array_elements(v_guesses) elem
            where (elem->>'track_id')::bigint = p_guess_id
        ) into v_already_guessed;

        if v_already_guessed then
            raise exception 'duplicate_guess';
        end if;

        select * into v_guess_track
        from public.music_tracks
        where id = p_guess_id and in_song;

        if not found then
            raise exception 'unknown_track';
        end if;

        if p_guess_id = v_secret.track_id then
            v_status := 'won';
            v_entry := jsonb_build_object(
                'type', 'correct',
                'stage', v_stage,
                'track_id', v_guess_track.id,
                'title', v_guess_track.title,
                'artist', v_guess_track.artist_name
            );
        else
            v_entry := jsonb_build_object(
                'type', 'wrong',
                'stage', v_stage,
                'track_id', v_guess_track.id,
                'title', v_guess_track.title,
                'artist', v_guess_track.artist_name
            );
        end if;
    end if;

    v_guesses := v_guesses || jsonb_build_array(v_entry);

    if v_status <> 'won' then
        if v_stage >= 5 then
            v_status := 'lost';
        else
            v_stage := v_stage + 1;
        end if;
    end if;

    v_state := v_state || jsonb_build_object(
        'status', v_status,
        'stage', v_stage,
        'guesses', v_guesses
    );

    update public.active_games
    set state = v_state,
        updated_at = now()
    where user_id = v_uid
      and mode = 'song'
      and difficulty = p_difficulty
      and image_mode = '';

    if v_status in ('won', 'lost') then
        v_daily_id := case when p_difficulty = 'daily' then (v_state->>'daily_id')::bigint else null end;
        v_play_date := case
            when p_difficulty = 'daily' and v_state ? 'play_date'
            then (v_state->>'play_date')::date
            else public.amsterdam_today()
        end;

        insert into public.song_results (user_id, track_id, mode, daily_id, solved_stage)
        values (
            v_uid,
            v_secret.track_id,
            p_difficulty,
            v_daily_id,
            case when v_status = 'won' then v_stage::smallint else null end
        )
        on conflict (user_id, daily_id) where daily_id is not null do nothing;

        v_streak := public.apply_player_streak(
            v_uid,
            'song',
            p_difficulty,
            '',
            v_status = 'won',
            case when v_status = 'won' then v_stage else null end,
            v_play_date
        );

        v_answer := jsonb_build_object(
            'title', v_answer_track.title,
            'artist', v_answer_track.artist_name,
            'artwork_url', v_answer_track.artwork_url,
            'track_view_url', v_answer_track.track_view_url,
            'giphy_id', v_answer_track.giphy_id
        );
    end if;

    return jsonb_build_object(
        'status', v_status,
        'stage', v_stage,
        'guesses', v_guesses,
        'streak', v_streak,
        'answer', v_answer
    );
end;
$$;

-- Report a preview failure; disables track after 2 failures.
create or replace function public.report_song_preview_failure(
    p_difficulty text,
    p_groups text[] default null::text[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_secret public.song_secrets%rowtype;
begin
    if v_uid is null then
        raise exception 'not_authenticated';
    end if;
    if p_difficulty is null or p_difficulty not in ('daily', 'infinite') then
        raise exception 'invalid_difficulty';
    end if;

    select * into v_secret
    from public.song_secrets
    where user_id = v_uid and difficulty = p_difficulty;

    if found then
        update public.music_tracks
        set preview_failures = preview_failures + 1,
            playable = case when preview_failures + 1 >= 2 then false else playable end
        where id = v_secret.track_id;
    end if;

    if p_difficulty = 'infinite' then
        update public.song_secrets
        set next_track_id = null
        where user_id = v_uid and difficulty = 'infinite';
        return public.start_song_round(p_groups, case when found then array[v_secret.track_id] else '{}'::bigint[] end);
    end if;

    return jsonb_build_object('retry', true);
end;
$$;

-- Grant execute only to authenticated (includes anonymous guest sessions).
revoke all on function public.music_catalog_version() from public;
grant execute on function public.music_catalog_version() to authenticated;

revoke all on function public.get_song_catalog() from public;
grant execute on function public.get_song_catalog() to authenticated;

revoke all on function public.get_song_groups() from public;
grant execute on function public.get_song_groups() to authenticated;

revoke all on function public.start_song_round(text[], bigint[]) from public;
grant execute on function public.start_song_round(text[], bigint[]) to authenticated;

revoke all on function public.get_song_daily() from public;
grant execute on function public.get_song_daily() to authenticated;

revoke all on function public.submit_song_guess(text, bigint) from public;
grant execute on function public.submit_song_guess(text, bigint) to authenticated;

revoke all on function public.report_song_preview_failure(text, text[]) from public;
grant execute on function public.report_song_preview_failure(text, text[]) to authenticated;

commit;
