'use client'

import { CalendarDays, Route, Timer } from 'lucide-react'
import type { Dictionary, Language } from '@/lib/dictionary'
import type { TrainingPlan } from '@/lib/supabase'
import { formatTodayLabel, formatWeekRange } from '@/lib/week-dates'

type TodayInfo = {
  todayIso: string
  weekStart: string
  weekEnd: string
}

export function StudentTrainingPlanPanel({
  t,
  todayInfo,
  language,
  latestPlan,
  todayPlan,
  isLoadingData,
  coachBound,
  coachStatusText,
}: {
  t: Dictionary
  todayInfo: TodayInfo
  language: Language
  latestPlan: TrainingPlan | undefined
  todayPlan: TrainingPlan | null
  isLoadingData: boolean
  coachBound: boolean
  coachStatusText: string
}) {
  return (
  <article id="training-plan" className="apple-card scroll-mt-28 p-6 md:p-8">
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-apple-blue">
          {t.schedule.dateRange} · {formatWeekRange(todayInfo.weekStart, language)}
        </p>
        <h2 className="mt-2 text-2xl font-black text-apple-gray-900">
          {t.schedule.thisWeeksPlan}
        </h2>
        <p className="mt-2 text-sm font-semibold text-apple-gray-600">
          {formatTodayLabel(todayInfo.todayIso, language)}
        </p>
      </div>
      <span className="rounded-full bg-black px-4 py-2 text-sm font-semibold text-white">
        {latestPlan ? '已同步' : '待同步'}
      </span>
    </div>

    {latestPlan ? (
      <div className={`rounded-3xl p-5 ${todayPlan ? 'bg-black text-white' : 'bg-apple-gray-100 text-apple-gray-900'}`}>
        {todayPlan && (
          <span className="mb-3 inline-flex rounded-full bg-white px-3 py-1 text-xs font-bold text-black">
            {t.schedule.todaysWorkout}
          </span>
        )}
        <p className="text-sm font-bold opacity-80">{latestPlan.workout_date}</p>
        <p className="mt-2 text-2xl font-black">{latestPlan.target}</p>
        <p className={`mt-2 ${todayPlan ? 'text-white/80' : 'text-apple-gray-600'}`}>
          {latestPlan.pace || '配速由教練視狀態調整'}
        </p>
        <p className={`mt-4 rounded-2xl p-4 text-sm leading-6 ${todayPlan ? 'bg-white/10 text-white/85' : 'bg-white text-apple-gray-600'}`}>
          {latestPlan.note || '完成後請回報 RPE、實際里程、心率與感受。'}
        </p>
      </div>
    ) : (
      <div className="rounded-3xl bg-apple-gray-100 p-6">
        <p className="text-sm font-semibold text-apple-blue">
          {isLoadingData ? '同步中' : '尚未同步課表'}
        </p>
        <h2 className="mt-2 text-2xl font-black text-apple-gray-900">
          {t.schedule.unsyncedThisWeekPlan}
        </h2>
        <p className="mt-3 leading-7 text-apple-gray-600">
          {coachBound
            ? '教練已綁定，課表尚未同步。請等待教練派發本週課表，你仍然可以提交自主訓練回饋。'
            : '如已報名但看不到資料，請用報名信箱登入，並聯絡教練確認帳號綁定。你仍然可以提交自主訓練回饋。'}
        </p>
        <a href="#feedback" className="mt-5 inline-flex rounded-full bg-black px-5 py-2 text-sm font-bold text-white">
          提交自主訓練回饋
        </a>
      </div>
    )}

    <div className="mt-6 grid gap-3 sm:grid-cols-3">
      {[
        { icon: Route, label: '訓練類型', value: todayPlan ? t.schedule.todaysWorkout : latestPlan?.target ? '本週訓練' : '自主回饋' },
        { icon: Timer, label: t.schedule.dateRange, value: formatWeekRange(todayInfo.weekStart, language) },
        { icon: CalendarDays, label: '教練', value: coachStatusText },
      ].map((item) => (
        <div key={item.label} className="rounded-2xl border border-black/10 bg-white p-4">
          <item.icon className="mb-3 h-5 w-5 text-apple-gray-700" />
          <p className="text-xs text-apple-gray-500">{item.label}</p>
          <p className="mt-1 font-bold text-apple-gray-900">{item.value}</p>
        </div>
      ))}
    </div>
  </article>
  )
}
