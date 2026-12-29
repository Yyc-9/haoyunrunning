'use client'

import { ArrowRight } from 'lucide-react'
import { localizeTrainingFeedback } from '@/lib/training-feedback-language'
import type { TrainingFeedback } from '@/lib/supabase'

type RecentLoadItem = {
  id: string
  label: string
  load: number
  distance: number
  rpe: number | null
}

export function StudentTrainingDataPanel({
  language,
  trainingStatus,
  loadZone,
  trainingLoad,
  planCount,
  completionRate,
  averageRpe,
  recoveryHint,
  totalDistance,
  recentFeedbackCount,
  averageHeartRate,
  completedPlanCount,
  intensityScore,
  recentLoadItems,
  maxRecentLoad,
  aerobicShare,
  tempoShare,
  hardShare,
  latestFeedback,
}: {
  language: string
  trainingStatus: string
  loadZone: string
  trainingLoad: number
  planCount: number
  completionRate: number
  averageRpe: number | null
  recoveryHint: string
  totalDistance: number
  recentFeedbackCount: number
  averageHeartRate: number | null
  completedPlanCount: number
  intensityScore: number
  recentLoadItems: RecentLoadItem[]
  maxRecentLoad: number
  aerobicShare: number
  tempoShare: number
  hardShare: number
  latestFeedback: TrainingFeedback | undefined
}) {
  const plans = { length: planCount }
  const recentFeedback = { length: recentFeedbackCount }

  return (
          <section id="training-data" className="scroll-mt-28">
<article className="apple-card mb-6 p-6 md:p-8">
  <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
    <div>
      <p className="text-sm font-semibold text-apple-blue">Training data</p>
      <h2 className="mt-1 text-2xl font-black text-apple-gray-900">訓練資料</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-apple-gray-600">
        用訓練負荷、完成率和體感趨勢，快速判斷這一週該推進、維持還是先恢復。
      </p>
    </div>
    <a href="#feedback" className="apple-button-secondary gap-2 px-5 py-2.5 text-sm">
      去回報
      <ArrowRight className="h-4 w-4" />
    </a>
  </div>

  <div className="grid gap-4 xl:grid-cols-[1.05fr_1fr]">
    <div className="rounded-3xl bg-black p-5 text-white">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-white/60">目前訓練狀態</p>
          <h3 className="mt-2 text-3xl font-black">{trainingStatus}</h3>
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-black">
          {loadZone}
        </span>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3">
        {[
          { label: '負荷', value: trainingLoad || '-' },
          { label: '完成率', value: plans.length > 0 ? `${completionRate}%` : '-' },
          { label: '平均 RPE', value: averageRpe ? averageRpe.toFixed(1) : '-' },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl bg-white/10 p-3">
            <p className="text-xs text-white/55">{item.label}</p>
            <p className="mt-1 text-xl font-black">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-2xl bg-white/10 p-4">
        <p className="text-xs text-white/55">目前狀態</p>
        <p className="mt-1 text-sm font-semibold leading-6">{recoveryHint}</p>
      </div>
    </div>

    <div className="grid gap-3 sm:grid-cols-2">
      {[
        { label: '近期里程', value: totalDistance > 0 ? `${totalDistance.toFixed(1)} km` : '先提交訓練回饋', note: language === 'en' ? `Last ${recentFeedback.length} feedback entries` : `最近 ${recentFeedback.length} 次回饋` },
        { label: '平均心率', value: averageHeartRate ? `${averageHeartRate}` : '回饋時可填寫', note: '來自已填寫記錄' },
        { label: '課表完成', value: plans.length > 0 ? `${completedPlanCount}/${plans.length}` : '待同步', note: '按訓練回饋匹配課表' },
        { label: '強度指數', value: intensityScore ? `${intensityScore}` : '提交 RPE 後生成', note: '由 RPE 換算' },
      ].map((item) => (
        <div key={item.label} className="rounded-2xl border border-black/10 bg-white p-4">
          <p className="text-xs font-semibold text-apple-gray-500">{item.label}</p>
          <p className="mt-2 text-2xl font-black text-apple-gray-900">{item.value}</p>
          <p className="mt-1 text-xs text-apple-gray-500">{item.note}</p>
        </div>
      ))}
    </div>
  </div>

  <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
    <div className="rounded-3xl border border-black/10 bg-white p-5">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-apple-gray-900">近 7 次訓練負荷</p>
          <p className="mt-1 text-xs text-apple-gray-500">里程 × RPE，用來觀察疲勞趨勢</p>
        </div>
        <span className="rounded-full bg-apple-gray-100 px-3 py-1 text-xs font-bold text-apple-gray-600">
          {recentLoadItems.length || 0} 次
        </span>
      </div>

      {recentLoadItems.length > 0 ? (
        <div className="flex h-44 items-end gap-2">
          {recentLoadItems.map((item) => (
            <div key={item.id} className="flex min-w-0 flex-1 flex-col items-center gap-2">
              <div className="flex h-32 w-full items-end rounded-full bg-apple-gray-100 px-1.5 py-1.5">
                <div
                  className="w-full rounded-full bg-gradient-to-t from-apple-blue to-apple-orange"
                  style={{ height: `${Math.max(10, Math.round((item.load / maxRecentLoad) * 100))}%` }}
                  title={`${item.distance.toFixed(1)} km · RPE ${item.rpe ?? '-'}`}
                />
              </div>
              <p className="truncate text-xs font-semibold text-apple-gray-500">{item.label}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-black/15 bg-apple-gray-100 p-6 text-center">
          <p className="font-bold text-apple-gray-900">還沒有負荷趨勢</p>
          <p className="mt-2 text-sm text-apple-gray-600">提交訓練回饋後，這裡會自動生成趨勢。</p>
        </div>
      )}
    </div>

    <div className="space-y-4">
      <div className="rounded-3xl border border-black/10 bg-white p-5">
        <p className="text-sm font-bold text-apple-gray-900">強度分布</p>
        <div className="mt-4 space-y-3">
          {[
            { label: '輕鬆 / 恢復', value: aerobicShare, color: 'bg-green-500' },
            { label: '節奏 / 穩態', value: tempoShare, color: 'bg-apple-blue' },
            { label: '高強度', value: hardShare, color: 'bg-apple-orange' },
          ].map((item) => (
            <div key={item.label}>
              <div className="mb-1 flex justify-between text-xs font-semibold text-apple-gray-600">
                <span>{item.label}</span>
                <span>{item.value}%</span>
              </div>
              <div className="h-2 rounded-full bg-apple-gray-100">
                <div className={`h-full rounded-full ${item.color}`} style={{ width: `${item.value}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-apple-gray-100 p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center xl:flex-col xl:items-start">
          <div>
            <p className="text-sm font-bold text-apple-gray-900">最近一次回饋</p>
            <p className="mt-1 text-sm leading-6 text-apple-gray-600">
              {latestFeedback
                ? `${new Date(latestFeedback.created_at).toLocaleString(language, {
                    month: 'numeric',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })} · ${latestFeedback.distance_km ?? '-'} km · RPE ${latestFeedback.rpe ?? '-'}`
                : '還沒有訓練回饋，完成一次訓練後從下方提交即可。'}
            </p>
          </div>
          <span className="inline-flex w-fit rounded-full bg-white px-3 py-1 text-xs font-bold text-apple-gray-700">
            {latestFeedback?.status === 'reviewed' ? '教練已看' : latestFeedback ? '等待教練查看' : '待開始'}
          </span>
        </div>
        {latestFeedback?.feeling && (
          <p data-training-feedback translate={language === 'en' ? 'no' : undefined} className="mt-4 whitespace-pre-line rounded-2xl bg-white p-4 text-sm leading-6 text-apple-gray-700">
            {localizeTrainingFeedback(latestFeedback.feeling, language)}
          </p>
        )}
      </div>
    </div>
  </div>
</article>
          </section>
  )
}
