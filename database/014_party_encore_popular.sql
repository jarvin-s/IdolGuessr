-- 014_party_encore_popular.sql
-- Adds a refreshable Top 100 popular K-pop pool for Party Encore rounds.
-- Marks music_tracks.in_encore_popular the same way in_unshuffled / in_encore
-- already mark catalogue membership, and stores encore_popular_rank (1..100)
-- so the public chart can stay in ranked order after a refresh.
-- When this pool is selected, Party group type, generation, and specific-group
-- filters are ignored. Previous filters are retained so they apply again when
-- the pool is deselected.
-- Solo Encore, Unshuffled, Visual, Classic, ranked queue,
-- host rules, and duel cron are unchanged.
-- Apply to the target database after merge. Do not run this from the app.
-- Refresh later: set in_encore_popular = false and encore_popular_rank = null,
-- then set both for the new track ids and ranks.
-- The music_tracks_bump trigger updates music_catalog_meta.

begin;

alter table public.music_tracks
    add column if not exists in_encore_popular boolean not null default false;

alter table public.music_tracks
    add column if not exists encore_popular_rank smallint;

alter table public.music_tracks
    drop constraint if exists music_tracks_encore_popular_rank_check;

create index if not exists music_tracks_encore_popular_idx
    on public.music_tracks (id)
    where in_encore_popular and in_encore and playable;

-- Seed the 2026-12-27 Top 100. Idempotent: clear the flag and rank, then mark these ids.
update public.music_tracks
set in_encore_popular = false,
    encore_popular_rank = null
where in_encore_popular
   or encore_popular_rank is not null;

update public.music_tracks t
set in_encore_popular = true,
    encore_popular_rank = v.rank
from (
    values
        (1530, 1), (159, 2), (4672, 3), (174, 4), (1046, 5),
        (160, 6), (148, 7), (4552, 8), (4143, 9), (209, 10),
        (165, 11), (836, 12), (237, 13), (2297, 14), (1988, 15),
        (69, 16), (13, 17), (4689, 18), (306, 19), (67, 20),
        (4720, 21), (2295, 22), (2962, 23), (2296, 24), (2302, 25),
        (4144, 26), (5, 27), (238, 28), (2862, 29), (6, 30),
        (4571, 31), (228, 32), (60, 33), (1222, 34), (243, 35),
        (245, 36), (2299, 37), (2300, 38), (2305, 39), (4556, 40),
        (2303, 41), (4139, 42), (1991, 43), (2298, 44), (2301, 45),
        (1815, 46), (2308, 47), (2309, 48), (141, 49), (147, 50),
        (227, 51), (2312, 52), (66, 53), (68, 54), (240, 55),
        (1416, 56), (175, 57), (239, 58), (154, 59), (298, 60),
        (875, 61), (1177, 62), (162, 63), (1483, 64), (177, 65),
        (307, 66), (210, 67), (161, 68), (164, 69), (22, 70),
        (2863, 71), (44, 72), (2294, 73), (300, 74), (226, 75),
        (136, 76), (52, 77), (80, 78), (176, 79), (77, 80),
        (254, 81), (1816, 82), (19, 83), (357, 84), (212, 85),
        (182, 86), (297, 87), (54, 88), (85, 89), (135, 90),
        (178, 91), (241, 92), (70, 93), (4688, 94), (211, 95),
        (179, 96), (255, 97), (81, 98), (834, 99), (358, 100)
) as v(id, rank)
where t.id = v.id;

alter table public.music_tracks
    add constraint music_tracks_encore_popular_rank_check
    check (
        (
            in_encore_popular
            and encore_popular_rank between 1 and 100
        )
        or (
            not in_encore_popular
            and encore_popular_rank is null
        )
    );

create unique index if not exists music_tracks_encore_popular_rank_key
    on public.music_tracks (encore_popular_rank)
    where encore_popular_rank is not null;

do $$
declare
    v_count integer;
    v_ranks integer;
begin
    select count(*) into v_count
    from public.music_tracks
    where in_encore_popular
      and in_encore
      and playable
      and preview_url is not null
      and encore_popular_rank between 1 and 100;
    if v_count <> 100 then
        raise exception 'expected 100 popular encore tracks, found %', v_count;
    end if;

    select count(distinct encore_popular_rank) into v_ranks
    from public.music_tracks
    where in_encore_popular;
    if v_ranks <> 100 then
        raise exception 'expected 100 unique popular ranks, found %', v_ranks;
    end if;
end $$;

drop function if exists public.get_encore_groups();

create or replace function public.get_encore_groups(p_popular boolean default false)
returns table(name text, song_count integer, gen integer, group_category text)
language sql
stable
security definer
set search_path to 'public'
as $function$
    with visual_meta as (
        select
            lower(btrim(u.group_name)) as key,
            min(u.gen)::int as gen,
            min(u.group_category) as group_category
        from public.unlimited_images u
        where nullif(btrim(u.group_name), '') is not null
        group by 1
    )
    select
        coalesce(t.group_name, t.artist_name) as name,
        count(*)::int as song_count,
        vm.gen,
        vm.group_category
    from public.music_tracks t
    left join visual_meta vm
      on vm.key = lower(
        case lower(btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name)))
          when 'zerobaseone' then 'zb1'
          else btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name))
        end
      )
    where t.in_encore
      and t.playable
      and t.preview_url is not null
      and (not coalesce(p_popular, false) or t.in_encore_popular)
    group by coalesce(t.group_name, t.artist_name), vm.gen, vm.group_category
    order by lower(coalesce(t.group_name, t.artist_name));
$function$;

create or replace function public.get_encore_catalog()
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
    with visual_meta as (
        select
            lower(btrim(u.group_name)) as key,
            min(u.gen)::int as gen,
            min(u.group_category) as group_category
        from public.unlimited_images u
        where nullif(btrim(u.group_name), '') is not null
        group by 1
    )
    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'id', t.id,
                'title', t.title,
                'artist_name', t.artist_name,
                'group_name', t.group_name,
                'search_terms', t.search_terms,
                'gen', vm.gen,
                'group_category', vm.group_category,
                'popular', t.in_encore_popular
            )
            order by lower(t.title), lower(t.artist_name)
        ),
        '[]'::jsonb
    )
    from public.music_tracks t
    left join visual_meta vm
      on vm.key = lower(
        case lower(btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name)))
          when 'zerobaseone' then 'zb1'
          else btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name))
        end
      )
    where (
        t.in_encore
        and t.playable
        and t.preview_url is not null
    )
    or exists (
        select 1
        from public.encore_dailies ed
        where ed.track_id = t.id
          and ed.play_date between current_date - 1 and current_date + 1
    );
$function$;

create or replace function public._duel_normalize_config(p_config jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v jsonb := coalesce(p_config, '{}'::jsonb);
  v_mode text := coalesce(v->>'game_mode', 'visual');
  v_image text := coalesce(v->>'image_mode', 'pixelated');
  v_group text := coalesce(v->>'group', 'both');
  v_encore_pool text := coalesce(nullif(v->>'encore_pool', ''), 'all');
  v_bad boolean;
  v_gens integer[];
  v_groups text[];
  v_encore_groups text[];
  v_max_players integer;
  v_round_seconds integer;
  v_pressure_seconds integer;
  v_max_guesses integer;
  v_c jsonb := public._duel_constants();
begin
  if coalesce(v->>'ranked', 'false') = 'true' then
    return jsonb_build_object(
      'ranked', true,
      'game_mode', 'visual',
      'image_mode', 'pixelated',
      'group', 'both',
      'gens', to_jsonb(array[2, 3, 4, 5]),
      'groups', '[]'::jsonb,
      'encore_groups', '[]'::jsonb,
      'encore_pool', 'all',
      'max_players', 2,
      'round_seconds', (v_c->>'round_seconds')::integer,
      'pressure_seconds', (v_c->>'pressure_seconds')::integer,
      'max_guesses', (v_c->>'max_guesses')::integer
    );
  end if;

  if v_mode not in ('visual', 'classic', 'unshuffled', 'encore')
     or v_image not in ('pixelated', 'zoom')
     or v_group not in ('boy-group', 'girl-group', 'both')
     or v_encore_pool not in ('all', 'popular') then
    raise exception 'invalid_config';
  end if;

  if not v ? 'gens' or v->'gens' is null then
    v_gens := array[2, 3, 4, 5];
  elsif jsonb_typeof(v->'gens') <> 'array' then
    raise exception 'invalid_config';
  else
    select exists (
      select 1
      from jsonb_array_elements(v->'gens') as gens(elem)
      where jsonb_typeof(elem) <> 'number'
         or (elem #>> '{}')::integer not in (2, 3, 4, 5)
    ) into v_bad;
    if coalesce(v_bad, true) then
      raise exception 'invalid_config';
    end if;
    select coalesce(array_agg(distinct (elem #>> '{}')::integer order by (elem #>> '{}')::integer), '{}')
      into v_gens
    from jsonb_array_elements(v->'gens') as gens(elem);
    if coalesce(cardinality(v_gens), 0) = 0 then
      raise exception 'invalid_config';
    end if;
  end if;

  if not v ? 'groups' or v->'groups' is null then
    v_groups := '{}';
  elsif jsonb_typeof(v->'groups') <> 'array' then
    raise exception 'invalid_config';
  else
    select exists (
      select 1
      from jsonb_array_elements(v->'groups') as groups(elem)
      where jsonb_typeof(elem) <> 'string'
         or length(btrim(elem #>> '{}')) = 0
         or length(elem #>> '{}') > 120
    ) into v_bad;
    if coalesce(v_bad, false) then
      raise exception 'invalid_config';
    end if;
    select coalesce(array_agg(distinct btrim(elem #>> '{}') order by btrim(elem #>> '{}')), '{}')
      into v_groups
    from jsonb_array_elements(v->'groups') as groups(elem);
    if coalesce(cardinality(v_groups), 0) > 400 then
      raise exception 'invalid_config';
    end if;
  end if;

  if not v ? 'encore_groups' or v->'encore_groups' is null then
    v_encore_groups := '{}';
  elsif jsonb_typeof(v->'encore_groups') <> 'array' then
    raise exception 'invalid_config';
  else
    select exists (
      select 1
      from jsonb_array_elements(v->'encore_groups') as groups(elem)
      where jsonb_typeof(elem) <> 'string'
         or length(btrim(elem #>> '{}')) = 0
         or length(elem #>> '{}') > 120
    ) into v_bad;
    if coalesce(v_bad, false) then
      raise exception 'invalid_config';
    end if;
    select coalesce(array_agg(distinct btrim(elem #>> '{}') order by btrim(elem #>> '{}')), '{}')
      into v_encore_groups
    from jsonb_array_elements(v->'encore_groups') as groups(elem);
    if coalesce(cardinality(v_encore_groups), 0) > 400 then
      raise exception 'invalid_config';
    end if;
  end if;

  begin
    v_max_players := coalesce((v->>'max_players')::integer, 40);
    v_round_seconds := coalesce((v->>'round_seconds')::integer, 0);
    v_pressure_seconds := coalesce((v->>'pressure_seconds')::integer, (v_c->>'pressure_seconds')::integer);
    if v_mode = 'classic' then
      v_max_guesses := coalesce((v->>'max_guesses')::integer, 8);
    elsif v_mode = 'encore' then
      v_max_guesses := 5;
    else
      v_max_guesses := coalesce((v->>'max_guesses')::integer, 6);
    end if;
  exception
    when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'invalid_config';
  end;

  if v_max_players < 2 or v_max_players > 40
     or v_round_seconds not in (0, 20, 30, 45, 60)
     or v_pressure_seconds not in (15, 30, 45, 60) then
    raise exception 'invalid_config';
  end if;

  if v_mode = 'classic' then
    if v_max_guesses not in (4, 6, 8, 10) then
      raise exception 'invalid_config';
    end if;
  elsif v_mode = 'encore' then
    v_max_guesses := 5;
  elsif v_max_guesses not in (4, 6) then
    raise exception 'invalid_config';
  end if;

  if v_mode <> 'encore' then
    v_encore_pool := 'all';
  end if;

  return jsonb_build_object(
    'ranked', false,
    'game_mode', v_mode,
    'image_mode', v_image,
    'group', v_group,
    'gens', to_jsonb(v_gens),
    'groups', to_jsonb(v_groups),
    'encore_groups', to_jsonb(v_encore_groups),
    'encore_pool', v_encore_pool,
    'max_players', v_max_players,
    'round_seconds', v_round_seconds,
    'pressure_seconds', v_pressure_seconds,
    'max_guesses', v_max_guesses
  );
end;
$function$;

create or replace function public._duel_pick_encore(p_config jsonb, p_exclude bigint[])
returns bigint
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_id bigint;
  v_groups text[];
  v_gens integer[];
  v_group text := coalesce(p_config->>'group', 'both');
  v_popular boolean := coalesce(p_config->>'encore_pool', 'all') = 'popular';
  v_all_gens boolean;
begin
  if v_popular then
    -- The popular pool uses every playable popular track, including when an
    -- existing lobby still stores filters chosen before enabling this option.
    v_groups := '{}';
    v_gens := '{}';
    v_group := 'both';
  else
    select coalesce(array_agg(value), '{}')
      into v_groups
    from jsonb_array_elements_text(coalesce(p_config->'encore_groups', '[]'::jsonb)) as picked(value);

    select coalesce(array_agg(value::integer), '{}')
      into v_gens
    from jsonb_array_elements_text(coalesce(p_config->'gens', '[]'::jsonb));
  end if;

  v_all_gens :=
    coalesce(cardinality(v_gens), 0) = 0
    or v_gens @> array[2, 3, 4, 5];

  with visual_meta as (
    select
      lower(btrim(u.group_name)) as key,
      min(u.gen)::int as gen,
      min(u.group_category) as group_category
    from public.unlimited_images u
    where nullif(btrim(u.group_name), '') is not null
    group by 1
  )
  select t.id into v_id
  from public.music_tracks t
  left join visual_meta vm
    on vm.key = lower(
      case lower(btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name)))
        when 'zerobaseone' then 'zb1'
        else btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name))
      end
    )
  where t.in_encore
    and t.playable
    and t.preview_url is not null
    and (not v_popular or t.in_encore_popular)
    and (
      coalesce(cardinality(v_groups), 0) = 0
      or coalesce(t.group_name, t.artist_name) = any (v_groups)
    )
    and (
      (
        v_group in ('both', '')
        and v_all_gens
      )
      or (
        vm.key is not null
        and (v_group in ('both', '') or vm.group_category = v_group)
        and (v_all_gens or vm.gen = any (v_gens))
      )
    )
    and (
      p_exclude is null
      or coalesce(cardinality(p_exclude), 0) = 0
      or not (t.id = any (p_exclude))
    )
  order by random()
  limit 1;

  if v_id is null then
    with visual_meta as (
      select
        lower(btrim(u.group_name)) as key,
        min(u.gen)::int as gen,
        min(u.group_category) as group_category
      from public.unlimited_images u
      where nullif(btrim(u.group_name), '') is not null
      group by 1
    )
    select t.id into v_id
    from public.music_tracks t
    left join visual_meta vm
      on vm.key = lower(
        case lower(btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name)))
          when 'zerobaseone' then 'zb1'
          else btrim(coalesce(nullif(btrim(t.group_name), ''), t.artist_name))
        end
      )
    where t.in_encore
      and t.playable
      and t.preview_url is not null
      and (not v_popular or t.in_encore_popular)
      and (
        coalesce(cardinality(v_groups), 0) = 0
        or coalesce(t.group_name, t.artist_name) = any (v_groups)
      )
      and (
        (
          v_group in ('both', '')
          and v_all_gens
        )
        or (
          vm.key is not null
          and (v_group in ('both', '') or vm.group_category = v_group)
          and (v_all_gens or vm.gen = any (v_gens))
        )
      )
    order by random()
    limit 1;
  end if;

  if v_id is null then
    raise exception 'not_enough_songs';
  end if;
  return v_id;
end;
$function$;

create or replace function public.get_encore_popular_chart()
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'rank', t.encore_popular_rank,
                'id', t.id,
                'title', t.title,
                'artist_name', t.artist_name,
                'group_name', t.group_name,
                'artwork_url', t.artwork_url
            )
            order by t.encore_popular_rank
        ),
        '[]'::jsonb
    )
    from public.music_tracks t
    where t.in_encore_popular
      and t.encore_popular_rank is not null;
$function$;

revoke all on function public.get_encore_groups(boolean) from public;
grant execute on function public.get_encore_groups(boolean) to anon, authenticated, service_role;

revoke all on function public.get_encore_catalog() from public;
grant execute on function public.get_encore_catalog() to anon, authenticated, service_role;

revoke all on function public.get_encore_popular_chart() from public;
grant execute on function public.get_encore_popular_chart() to anon, authenticated, service_role;

revoke all on function public._duel_normalize_config(jsonb) from public;
revoke all on function public._duel_pick_encore(jsonb, bigint[]) from public;
grant execute on function public._duel_pick_encore(jsonb, bigint[]) to anon, authenticated, service_role;

commit;
