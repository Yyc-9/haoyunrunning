-- 班級課次訓練計劃。
-- 這份 migration 只放在預覽分支，不要套用到預覽與正式站共用的 Supabase。
-- 應用程式目前用規則模組與範例預覽頁示範；未套用前不會寫入這兩張表。

create table public.class_session_plans (
  id uuid primary key default gen_random_uuid(),
  course_season_course_id uuid not null references public.course_season_courses(id) on delete cascade,
  session_date date not null,
  coach_id uuid not null references public.profiles(id) on delete restrict,
  title text not null default '',
  body text not null default '',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_season_course_id, session_date)
);

create index class_session_plans_coach_idx on public.class_session_plans (coach_id, session_date);

create trigger class_session_plans_set_updated_at
before update on public.class_session_plans
for each row execute function public.set_updated_at();

alter table public.class_session_plans enable row level security;
revoke all on public.class_session_plans from public, anon, authenticated;
grant select, insert, update, delete on public.class_session_plans to service_role;

create table public.class_session_plan_reminders (
  id uuid primary key default gen_random_uuid(),
  course_season_course_id uuid not null references public.course_season_courses(id) on delete cascade,
  session_date date not null,
  coach_id uuid not null references public.profiles(id) on delete restrict,
  sent_at timestamptz not null default now(),
  unique (course_season_course_id, session_date, coach_id)
);

create index class_session_plan_reminders_coach_idx on public.class_session_plan_reminders (coach_id, sent_at desc);

alter table public.class_session_plan_reminders enable row level security;
revoke all on public.class_session_plan_reminders from public, anon, authenticated;
grant select, insert on public.class_session_plan_reminders to service_role;

comment on table public.class_session_plans is '教練為自己的班撰寫的課次訓練計劃。可提前發布；學員在開課前 1 小時且 GPS 打卡成功後才可見。';
comment on table public.class_session_plan_reminders is '開課前 1 小時仍未發布時留給教練的提醒。預覽分支尚未寫入這張表。';
