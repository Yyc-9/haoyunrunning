import { allCourses, type Course } from '@/lib/goodluck-data'

function template(slug: string, baseSlug: string, patch: Partial<Course>): Course {
  const base = allCourses.find((course) => course.slug === baseSlug) ?? allCourses[0]
  return { ...base, ...patch, slug }
}

/** Distinct template identities for classes that previously reused another class's template. */
export const supplementalCourseTemplates: Record<string, Course> = {
  'xinzhuang-beginner-thursday': template('xinzhuang-beginner-thursday', 'hsinchu-beginner-tuesday', {
    name: '新莊初階班',
    title: '新莊初階班',
    weekday: '週四',
    location: '新北市',
    city: '新北市',
    focus: '初階／打底：呼吸節奏、跑姿觀念與運動習慣建立',
    slogan: '我們陪你把底打穩 — 以初階訓練穩定累積',
    signupUrl: '/courses/xinzhuang-beginner-thursday/register',
  }),
  'hsinchu-mixed-training-tuesday': template('hsinchu-mixed-training-tuesday', 'zhubei-night-run-monday', {
    name: '混合訓練',
    title: '混合訓練',
    weekday: '週二',
    location: '新竹市',
    city: '新竹市',
    focus: '透過混合訓練，結合跑步與各項功能性體能動作，為學員建構完整的耐力與體能基礎。',
    slogan: '混合訓練是獨立課期，不跟第四季一般班級同一套招生節奏。',
    campaignLabel: '混合訓練｜2026/11–2027/1',
    targetAudience: '以混合訓練為目標，想加強跑步與混合訓練表現的學員。',
    signupUrl: '/courses/hsinchu-mixed-training-tuesday/register',
  }),
}
