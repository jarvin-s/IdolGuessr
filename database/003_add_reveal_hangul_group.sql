-- Migration: Add reveal_hangul_group function
-- Description: Adds the missing reveal_hangul_group() RPC that reveals the group name
--              for the current hangul game round. This function was present in dev but
--              missing from production, causing ~1000 404 errors per day.

-- Drop the function if it exists (for idempotent reapplication)
drop function if exists public.reveal_hangul_group();

-- Create the reveal_hangul_group function
create or replace function public.reveal_hangul_group()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_state jsonb;
  v_idol integer;
  v_group text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  
  -- Get the current hangul game state
  select state into v_state from public.active_games
  where user_id = v_uid and mode = 'hangul' and difficulty = '' and image_mode = ''
  for update;
  
  if v_state is null then raise exception 'no_active_round'; end if;
  
  -- Get the current idol id
  v_idol := nullif(v_state->>'current_idol_id', '')::integer;
  if v_idol is null then raise exception 'no_active_round'; end if;
  
  -- Mark that we've revealed the group for this idol
  v_state := v_state || jsonb_build_object('hint_idol_id', v_idol);
  
  update public.active_games
  set state = v_state, updated_at = now()
  where user_id = v_uid and mode = 'hangul' and difficulty = '' and image_mode = '';
  
  -- Look up and return the group name
  select h.group_name into v_group from public.hangul_idols h where h.id = v_idol;
  
  return jsonb_build_object('group_name', v_group);
end;
$$;

-- Grant execute permission to authenticated users
grant execute on function public.reveal_hangul_group() to authenticated;
