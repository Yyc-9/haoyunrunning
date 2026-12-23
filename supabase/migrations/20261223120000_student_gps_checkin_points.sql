-- Do not apply this migration from the agent. Live +1 GPS points cannot be
-- stored until this table exists on the shared database.
--
-- Adds a ledger for 1 point per successful student GPS check-in.
-- Unique per enrollment + course + session, matching student_course_checkins.
-- Does not backfill historical check-ins.
-- Does not change medal points, class plans, enrollments, or existing
-- point_redemptions.points_cost rows.

create table if not exists public.student_gps_checkin_points (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  enrollment_id uuid not null references public.signup_leads(id) on delete cascade,
  course_season_course_id uuid not null references public.course_season_courses(id) on delete cascade,
  session_date date not null,
  points integer not null default 1 check (points = 1),
  awarded_at timestamptz not null default now(),
  unique (enrollment_id, course_season_course_id, session_date)
);

create index if not exists student_gps_checkin_points_student_idx
  on public.student_gps_checkin_points (student_id, awarded_at desc);

alter table public.student_gps_checkin_points enable row level security;
revoke all on public.student_gps_checkin_points from public, anon, authenticated;
grant select, insert on public.student_gps_checkin_points to service_role;
