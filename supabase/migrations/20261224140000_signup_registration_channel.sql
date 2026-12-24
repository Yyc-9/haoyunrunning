-- Do not apply this migration from the agent. Preview and production share
-- the same Supabase database. Apply this on the shared database before or
-- together with the production release. Until these columns exist, the
-- registration API stores the same channel answers in signup_leads.payload
-- and retries the insert without the new columns, so enrollment itself
-- does not fail.
--
-- Adds nullable columns on signup_leads. Existing enrollments stay unchanged
-- and continue to display as 未填寫. This file does not backfill or rewrite
-- historical registrations, archived seasons, billing, or returning-student
-- pricing.

alter table public.signup_leads
  add column if not exists registration_channel text,
  add column if not exists registration_channel_coach_key text,
  add column if not exists registration_channel_coach_name text;

alter table public.signup_leads
  drop constraint if exists signup_leads_registration_channel_check;

alter table public.signup_leads
  add constraint signup_leads_registration_channel_check
  check (
    registration_channel is null
    or registration_channel in (
      'instagram',
      'website_search',
      'trial_class',
      'coach_referral',
      'returning_student_referral'
    )
  );

create index if not exists signup_leads_registration_channel_idx
  on public.signup_leads (season_id, registration_channel)
  where source = 'course_payment';
