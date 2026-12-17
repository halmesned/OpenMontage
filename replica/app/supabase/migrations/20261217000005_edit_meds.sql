-- Editing a schedule or pausing / archiving a medication leaves 'pending' rows that
-- materialise_doses() made for the old plan. detect_missed() would later mark them missed
-- and alert caregivers about doses that were never due. Drop the future, untouched ones;
-- the next materialise_doses() run fills in the new plan. Logged doses (taken, skipped,
-- rescheduled) are history and stay.

create or replace function drop_stale_pending() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'schedules' then
    delete from dose_events
    where schedule_id = new.id and status = 'pending' and scheduled_at > now();
  elsif new.status <> 'active' then
    delete from dose_events
    where medication_id = new.id and status = 'pending' and scheduled_at > now();
  end if;
  return new;
end $$;

create trigger schedules_drop_stale after update of kind, times, weekdays, every_n_days, qty_per_dose, start_date, end_date, tz_mode, timezone
  on schedules for each row execute function drop_stale_pending();

create trigger medications_drop_stale after update of status
  on medications for each row when (old.status is distinct from new.status) execute function drop_stale_pending();

revoke execute on function drop_stale_pending() from public, anon, authenticated;


-- S14 caregivers: the owner sees who follows their profile. app_users is private (self only),
-- so the names come through this owner-checked function rather than a wider read policy.
create or replace function list_members(p_profile uuid)
returns table (user_id uuid, display_name text, role text, visibility text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_profile_owner(p_profile) then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select pm.user_id, coalesce(u.display_name, ''), pm.role, pm.visibility, pm.created_at
    from profile_members pm join app_users u on u.id = pm.user_id
    where pm.profile_id = p_profile
    order by pm.created_at;
end $$;

revoke execute on function list_members(uuid) from public, anon;
grant execute on function list_members(uuid) to authenticated;
