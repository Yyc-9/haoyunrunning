'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Dictionary, Language } from '@/lib/dictionary'
import type { TrainingPlan } from '@/lib/supabase'
import { formatTodayLabel, formatWeekRange, isToday } from '@/lib/week-dates'

type TodayInfo = {
  todayIso: string
  weekStart: string
  weekEnd: string
}

export function StudentWeekPlanPanel({
  t,
  todayInfo,
  language,
  groupedPlans,
  scrollPlanTrack,
}: {
  t: Dictionary
  todayInfo: TodayInfo
  language: Language
  groupedPlans: Array<{ week: number; plans: TrainingPlan[] }>
  scrollPlanTrack: (week: number, direction: 'left' | 'right') => void
}) {
  return (
  <article className="apple-card min-w-0 overflow-hidden p-6 md:p-8">
    <div className="mb-5">
      <h2 className="text-xl font-bold text-apple-gray-900">{t.schedule.thisWeeksPlan}</h2>
      <p className="mt-2 text-sm font-semibold text-apple-gray-600">
        {t.schedule.dateRange} · {formatWeekRange(todayInfo.weekStart, language)}
      </p>
      <p className="mt-1 text-sm text-apple-gray-500">
        {formatTodayLabel(todayInfo.todayIso, language)}
      </p>
    </div>
    {groupedPlans.length > 0 ? (
      <div className="space-y-5">
        {groupedPlans.map((group) => (
          <div key={group.week} className="min-w-0 rounded-3xl border border-black/10 bg-white p-5">
            <div className="mb-4 flex items-center justify-end gap-3">
              <div className="flex items-center gap-2">
                <p className="hidden text-xs font-semibold text-apple-gray-500 sm:block">橫向滑動查看</p>
                <button
                  type="button"
                  onClick={() => scrollPlanTrack(group.week, 'left')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white text-apple-gray-700 transition hover:bg-apple-gray-100"
                  aria-label={language === 'en' ? `Scroll week ${group.week} plan left` : `向左查看第 ${group.week} 週課表`}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollPlanTrack(group.week, 'right')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white text-apple-gray-700 transition hover:bg-apple-gray-100"
                  aria-label={language === 'en' ? `Scroll week ${group.week} plan right` : `向右查看第 ${group.week} 週課表`}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div
              id={`week-plan-track-${group.week}`}
              className="flex max-w-full min-w-0 snap-x gap-3 overflow-x-auto overscroll-x-contain scroll-smooth pb-2"
            >
              {group.plans.map((workout) => (
                <div
                  key={workout.id}
                  className={`w-[220px] shrink-0 snap-start rounded-2xl p-4 sm:w-[240px] ${
                    isToday(workout.workout_date, todayInfo.todayIso)
                      ? 'bg-black text-white'
                      : 'bg-apple-gray-100 text-apple-gray-900'
                  }`}
                >
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <p className="text-sm font-bold">{workout.workout_date}</p>
                    {isToday(workout.workout_date, todayInfo.todayIso) && (
                      <span className="rounded-full bg-white px-2 py-1 text-[11px] font-bold text-black">
                        {t.schedule.todaysWorkout}
                      </span>
                    )}
                  </div>
                  <p className={`text-sm leading-6 ${isToday(workout.workout_date, todayInfo.todayIso) ? 'text-white/85' : 'text-apple-gray-700'}`}>
                    {workout.target}
                  </p>
                  {workout.pace && (
                    <p className={`mt-3 rounded-full px-3 py-1 text-xs font-semibold ${isToday(workout.workout_date, todayInfo.todayIso) ? 'bg-white/15 text-white' : 'bg-white text-apple-gray-600'}`}>
                      {workout.pace}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    ) : (
      <div className="rounded-3xl border border-dashed border-black/15 bg-white p-6 text-center">
        <p className="font-bold text-apple-gray-900">{t.schedule.unsyncedThisWeekPlan}</p>
        <p className="mt-2 text-sm leading-6 text-apple-gray-600">
          如果你已經報名，請先確認登入的是報名信箱；仍看不到資料時，請聯絡教練綁定帳號。你仍然可以提交自主訓練回饋。
        </p>
      </div>
    )}
  </article>
  )
}
