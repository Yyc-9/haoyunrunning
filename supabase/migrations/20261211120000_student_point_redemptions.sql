-- Student medal points and offline gift queue.
-- Keep this file on the branch only. Do not apply it to the shared database.
-- It does not insert enrollments, coach assignments, seasons, class times, or any account.

insert into public.achievement_badges (slug, name, description, unlock_hint, icon, category, rarity, display_order)
values
  ('daily-checkin', '日常打卡', '用 GPS 完成一次課堂打卡，立刻解鎖當天課表。', '課堂 GPS 打卡成功後取得。這不算官方到課。', 'map-pin', '課程', 'common', 25)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  unlock_hint = excluded.unlock_hint,
  icon = excluded.icon,
  category = excluded.category,
  rarity = excluded.rarity,
  display_order = excluded.display_order,
  active = true,
  updated_at = now();

update public.achievement_badges
set unlock_hint = '第一筆課程報名成立後取得。', updated_at = now()
where slug = 'first-course';

update public.achievement_badges
set unlock_hint = '上傳一筆完賽成績後取得。', updated_at = now()
where slug = 'first-finish';

create table if not exists public.point_redemptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  gift_slug text not null,
  gift_name text not null,
  points_cost integer not null check (points_cost > 0),
  class_name text not null default '',
  course_season_course_id uuid,
  coach_profile_ids uuid[] not null default '{}',
  coach_name text not null default '',
  assignee text not null check (assignee in ('coach', 'super_admin')),
  status text not null default 'queued' check (status in ('queued', 'delivered')),
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);

create index if not exists point_redemptions_student_idx
  on public.point_redemptions (student_id, created_at desc);

alter table public.point_redemptions enable row level security;
revoke all on public.point_redemptions from public, anon, authenticated;
grant select, insert, update on public.point_redemptions to service_role;
