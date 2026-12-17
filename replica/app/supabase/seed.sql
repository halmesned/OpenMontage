-- Development seed: realistic fake data, no real people. Run after signing up once in the app:
--   psql "$DATABASE_URL" -v email=you@example.com -f supabase/seed.sql
-- Adds three medications with daily schedules to that account's own profile.
with p as (
  select pr.id as profile_id, pr.timezone from profiles pr join auth.users u on u.id = pr.owner_user_id
  where u.email = :'email' and pr.relation = 'self'
), m as (
  insert into medications (profile_id, name, strength, strength_unit, color, instructions, stock_qty, refill_threshold)
  select profile_id, x.name, x.strength, 'mg', x.color, x.instr, x.stock, 7 from p,
    (values ('ميتفورمين', 500, 'blue', 'مع الطعام', 60), ('أملوديبين', 5, 'white', '', 28), ('أتورفاستاتين', 20, 'pink', 'مساءً', 6))
      as x(name, strength, color, instr, stock)
  returning id, profile_id, name
)
insert into schedules (medication_id, kind, times, timezone)
select m.id, 'daily',
  case m.name when 'ميتفورمين' then array['08:00','20:00']::time[] when 'أملوديبين' then array['09:00']::time[] else array['21:30']::time[] end,
  (select timezone from p)
from m;
select materialise_doses();
