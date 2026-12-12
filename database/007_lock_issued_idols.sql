-- Stop free idol rerolls in visual infinite and Hangul.
--
-- focus_issued_idol used to accept any idol id. with_issued_idol appended
-- that id to issued_ids, and a switch with zero guesses did not cost a skip
-- or a loss. Players could keep focusing idols they already knew.
--
-- An idol is now accepted only when it is the current idol, or the next id
-- in state.issued_ids after issued_index (the queue take*Images already
-- issued). Anything else raises not_issued. with_issued_idol no longer
-- appends.
--
-- Leaving an unfinished idol for that next id spends one skip when
-- skips_remaining > 0. A skip that consume_round_skip already armed is not
-- charged again. With no skips left, the leave is stored as a loss through
-- apply_player_streak and the round stays on the current idol with
-- last_outcome = 'lost'. Won rounds and a refresh of the current idol are
-- unchanged.
--
-- Based on the dev definitions of focus_issued_idol(text, text, text, text)
-- and with_issued_idol(jsonb, integer). Same signatures. Safe to re-run.

create or replace function public.with_issued_idol(p_state jsonb, p_idol_id integer)
returns jsonb
language plpgsql
stable
set search_path to 'public'
as $function$
declare
  v_ids jsonb := coalesce(p_state->'issued_ids', '[]'::jsonb);
  v_pos integer;
begin
  if p_idol_id is null then
    return p_state;
  end if;
  if jsonb_typeof(v_ids) is distinct from 'array' then
    v_ids := '[]'::jsonb;
  end if;
  select t.ord - 1 into v_pos
  from jsonb_array_elements_text(v_ids) with ordinality as t(id, ord)
  where t.id ~ '^[0-9]+$' and t.id::integer = p_idol_id
  limit 1;
  if v_pos is null then
    return p_state;
  end if;
  return p_state || jsonb_build_object(
    'issued_ids', v_ids,
    'issued_index', v_pos,
    'current_idol_id', p_idol_id
  );
end;
$function$;

create or replace function public.focus_issued_idol(
  p_pool text,
  p_img_bucket text,
  p_difficulty text default ''::text,
  p_image_mode text default ''::text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_mode text;
  v_difficulty text;
  v_image_mode text;
  v_idol_id integer;
  v_kept integer;
  v_state jsonb;
  v_limits record;
  v_current integer;
  v_outcome text;
  v_skip_armed boolean;
  v_used integer;
  v_ids jsonb;
  v_len integer;
  v_index integer;
  v_next integer;
  v_skips integer;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_pool = 'unlimited' then
    v_mode := 'infinite';
    v_difficulty := coalesce(p_difficulty, 'normal');
    v_image_mode := coalesce(p_image_mode, 'pixelated');
    if p_img_bucket ~ '^[0-9]+$' then
      select id into v_idol_id from public.unlimited_images where id = p_img_bucket::integer;
    end if;
    if v_idol_id is null and coalesce(p_img_bucket, '') <> '' then
      select id into v_idol_id from public.unlimited_images where img_bucket = p_img_bucket order by id limit 1;
    end if;
  elsif p_pool = 'hangul' then
    v_mode := 'hangul';
    v_difficulty := '';
    v_image_mode := '';
    if p_img_bucket ~ '^[0-9]+$' then
      select id into v_idol_id from public.hangul_idols where id = p_img_bucket::integer;
    end if;
    if v_idol_id is null and coalesce(p_img_bucket, '') <> '' then
      select id into v_idol_id from public.hangul_idols
      where img_bucket = p_img_bucket
      order by id
      limit 1;
    end if;
  else
    raise exception 'invalid_pool';
  end if;
  if v_idol_id is null then raise exception 'unknown_idol'; end if;

  select state into v_state from public.active_games
  where user_id = v_uid and mode = v_mode and difficulty = v_difficulty and image_mode = v_image_mode
  for update;
  if v_state is null then
    raise exception 'not_issued';
  end if;

  if p_pool = 'unlimited' and coalesce(p_img_bucket, '') !~ '^[0-9]+$' then
    select u.id into v_kept
    from public.unlimited_images u
    where u.id = nullif(v_state->'issued_ids'->>coalesce((v_state->>'issued_index')::integer, 0), '')::integer
      and u.img_bucket = p_img_bucket;
    if v_kept is not null then
      v_idol_id := v_kept;
    end if;
  end if;

  select * into v_limits from public.round_limits(p_pool, v_difficulty);
  v_ids := coalesce(v_state->'issued_ids', '[]'::jsonb);
  if jsonb_typeof(v_ids) is distinct from 'array' then
    v_ids := '[]'::jsonb;
  end if;
  v_len := coalesce(jsonb_array_length(v_ids), 0);
  v_index := coalesce((v_state->>'issued_index')::integer, 0);
  v_current := nullif(v_state->>'current_idol_id', '')::integer;
  v_outcome := v_state->>'last_outcome';
  v_skip_armed := coalesce((v_state->>'skip_armed')::boolean, false);
  v_used := case
    when jsonb_typeof(v_state->'guesses') = 'array' then jsonb_array_length(v_state->'guesses')
    else 0
  end;
  v_skips := coalesce((v_state->>'skips_remaining')::integer, 0);
  v_next := null;
  if v_index >= 0 and v_index + 1 < v_len and (v_ids->>(v_index + 1)) ~ '^[0-9]+$' then
    v_next := (v_ids->>(v_index + 1))::integer;
  end if;

  if coalesce(v_outcome, '') = 'lost' and v_current is not null then
    raise exception 'round_finished';
  end if;

  if v_current is not null
     and coalesce(v_outcome, '') not in ('won', 'lost')
     and v_skip_armed = false
     and coalesce(v_limits.max_guesses, 0) > 0
     and v_used >= v_limits.max_guesses then
    perform public.apply_player_streak(v_uid, v_mode, v_difficulty, v_image_mode, false, v_used);
    v_outcome := 'lost';
    v_state := v_state || jsonb_build_object('last_outcome', 'lost');
  end if;

  if not (
    (v_current is not null and v_idol_id = v_current)
    or (v_next is not null and v_idol_id = v_next)
  ) then
    raise exception 'not_issued';
  end if;

  if v_current is distinct from v_idol_id
     and coalesce(v_outcome, '') not in ('won', 'lost') then
    if v_skip_armed then
      null;
    elsif v_skips > 0 then
      v_state := v_state || jsonb_build_object('skips_remaining', v_skips - 1);
    else
      perform public.apply_player_streak(v_uid, v_mode, v_difficulty, v_image_mode, false, v_used);
      v_state := v_state || jsonb_build_object('last_outcome', 'lost', 'skip_armed', false);
      update public.active_games
        set state = v_state, updated_at = now()
        where user_id = v_uid and mode = v_mode and difficulty = v_difficulty and image_mode = v_image_mode;
      return jsonb_build_object(
        'ok', false,
        'status', 'lost',
        'hints_remaining', v_state->'hints_remaining',
        'skips_remaining', v_state->'skips_remaining'
      );
    end if;
  end if;

  if v_current is distinct from v_idol_id then
    v_state := v_state || jsonb_build_object(
      'current_idol_id', v_idol_id,
      'guesses', '[]'::jsonb,
      'guess_statuses', '[]'::jsonb,
      'last_outcome', null,
      'skip_armed', false
    );
  else
    v_state := v_state || jsonb_build_object('current_idol_id', v_idol_id);
  end if;

  v_state := public.with_issued_idol(v_state, v_idol_id);
  insert into public.active_games (user_id, mode, difficulty, image_mode, state)
  values (v_uid, v_mode, v_difficulty, v_image_mode, v_state)
  on conflict (user_id, mode, difficulty, image_mode) do update
    set state = excluded.state, updated_at = now();
  return jsonb_build_object(
    'ok', true,
    'hints_remaining', v_state->'hints_remaining',
    'skips_remaining', v_state->'skips_remaining'
  );
end;
$function$;

revoke execute on function public.with_issued_idol(jsonb, integer)
  from public, anon, authenticated;
