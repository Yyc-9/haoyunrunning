'use client'

import type { ReactNode } from 'react'
import { CalendarRange, Save, Undo2 } from 'lucide-react'
import CourseRegistrationQuestionEditor from '@/components/admin/CourseRegistrationQuestionEditor'
import { CourseScheduleBadgeFields } from '@/components/admin/CourseScheduleBadgeFields'
import { ClassTimeWheelPicker } from '@/components/admin/ClassTimeWheelPicker'
import { CourseDataChoiceFields, CoursePeriodDateFields, CourseSessionDayPicker } from '@/components/admin/CourseDataEntry'
import { courseTimetableName } from '@/lib/course-name'
import type { CourseBillingConfig } from '@/lib/course-pricing'
import { courseSeasonCampaignLabel } from '@/lib/course-seasons'
import { displayCourseLocation, displayCourseTime } from '@/lib/course-sort'
import { publicCoursePeriod } from '@/lib/public-course-presentation'
import type { CourseOverride } from '@/lib/site-content'

type CoachOption = { coachKey: string; displayName: string; published: boolean }

export function CourseDataEditor({
  english,
  seasonCode,
  draft,
  setDraft,
  capacity,
  setCapacity,
  billing,
  setBilling,
  classTimes,
  meetingPoints,
  coaches,
  previewSlug,
  onToggleCoach,
  onMoveCoach,
  onRebuildDates,
  onSessionMark,
  onRestore,
  onSave,
  saveLabel,
  message,
  classTimePicker = 'choices',
}: {
  english: boolean
  seasonCode: string
  draft: CourseOverride
  setDraft: (update: (current: CourseOverride) => CourseOverride) => void
  capacity: number
  setCapacity: (value: number) => void
  billing: CourseBillingConfig
  setBilling: (update: (current: CourseBillingConfig) => CourseBillingConfig) => void
  classTimes: readonly string[]
  meetingPoints: readonly string[]
  coaches: readonly CoachOption[]
  previewSlug: string
  onToggleCoach: (coachKey: string, selected: boolean) => void
  onMoveCoach: (coachKey: string, direction: -1 | 1) => void
  onRebuildDates: () => void
  onSessionMark: (next: { period: string; sessionDates: string[] }) => void
  onRestore: () => void
  onSave: () => void
  saveLabel: string
  message?: string
  classTimePicker?: 'choices' | 'wheel'
}) {
  const t = (zh: string, en: string) => english ? en : zh
  const name = String(draft.name ?? '')
  const timetable = courseTimetableName(name, String(draft.timetableName ?? ''))
  const clock = displayCourseTime(String(draft.classTime ?? ''))
  const publicPeriod = publicCoursePeriod(String(draft.period ?? ''), billing.sessionDates)
  const publicPlace = displayCourseLocation(String(draft.location ?? ''))
  const selectedCoaches = draft.coachKeys ?? []

  return (
    <div className="course-data-editor space-y-5">
      <EditorGroup title={t('課程詳情頂部', 'Top of the class page')}>
        <label className="flex items-start gap-3 md:col-span-2">
          <input type="checkbox" checked={draft.includeSeasonInName !== false} onChange={(event) => setDraft((current) => ({ ...current, includeSeasonInName: event.target.checked }))} className="mt-1 h-4 w-4" />
          <span className="block text-sm font-black text-apple-gray-900">{t('課程名稱自動加上年份與季度', 'Prefix the class name with the year and quarter')}</span>
        </label>
        <Setting
          label={t('課程名稱', 'Class name')}
          current={t(`前台標題：${name || '尚未填寫'}`, `Public title: ${name || 'Not filled in'}`)}
        >
          <input value={name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} className="apple-input" />
        </Setting>
        <Setting
          label={t('季度英文小標', 'Season English eyebrow')}
          current={t(`前台小標：${String(draft.customCampaignLabel || '').trim() || courseSeasonCampaignLabel(seasonCode) || '尚未產生'}`, `Public eyebrow: ${String(draft.customCampaignLabel || '').trim() || courseSeasonCampaignLabel(seasonCode) || 'Not generated'}`)}
        >
          <input value={String(draft.customCampaignLabel ?? '')} placeholder={courseSeasonCampaignLabel(seasonCode)} onChange={(event) => setDraft((current) => ({ ...current, customCampaignLabel: event.target.value, campaignLabel: event.target.value || courseSeasonCampaignLabel(seasonCode) }))} className="apple-input" />
        </Setting>
        <Setting label={t('課程主標語', 'Class headline')} wide>
          <input value={String(draft.slogan ?? '')} onChange={(event) => setDraft((current) => ({ ...current, slogan: event.target.value }))} className="apple-input" />
        </Setting>
        <CourseDataChoiceFields
            part="audience"
            plain
            weekday=""
            classTime=""
            meetingPoint=""
            targetAudience={String(draft.targetAudience ?? '')}
            focus=""
            classTimes={[]}
            meetingPoints={[]}
            onWeekday={() => undefined}
            onClassTime={() => undefined}
            onMeetingPoint={() => undefined}
            onTargetAudience={(targetAudience) => setDraft((current) => ({ ...current, targetAudience }))}
            onFocus={() => undefined}
          />
        <Setting label={t('本期訓練重點', 'Training highlights')} wide>
          <textarea rows={4} value={(draft.trainingItems ?? []).join('\n')} onChange={(event) => setDraft((current) => ({ ...current, trainingItems: event.target.value.split('\n').slice(0, 3) }))} className="apple-input resize-y" />
        </Setting>
      </EditorGroup>

      <EditorGroup title={t('課表卡片', 'Timetable card')}>
        <Setting
          label={t('課表顯示名稱', 'Timetable name')}
          current={t(`前台卡片標題：${timetable || '尚未填寫'}`, `Public card title: ${timetable || 'Not filled in'}`)}
          wide
        >
          <input value={String(draft.timetableName ?? '')} onChange={(event) => setDraft((current) => ({ ...current, timetableName: event.target.value }))} className="apple-input" maxLength={180} placeholder={t('例如週四新莊初階班', 'For example, Thursday Xinzhuang Beginner Class')} />
        </Setting>
        <CourseScheduleBadgeFields
          badge={draft.scheduleBadge}
          previewSlug={previewSlug}
          english={english}
          sampleCourse={{
            name,
            timetableName: String(draft.timetableName ?? ''),
          }}
          onChange={(scheduleBadge) => setDraft((current) => ({ ...current, scheduleBadge }))}
        />
        <CourseDataChoiceFields
          part="weekday"
          plain
          hideClassTime={classTimePicker === 'wheel'}
          weekday={String(draft.weekday ?? '')}
          classTime={String(draft.classTime ?? '')}
          meetingPoint=""
          targetAudience=""
          focus=""
          classTimes={classTimes}
          meetingPoints={[]}
          onWeekday={(weekday) => setDraft((current) => ({ ...current, weekday }))}
          onClassTime={(classTime) => setDraft((current) => ({ ...current, classTime }))}
          onMeetingPoint={() => undefined}
          onTargetAudience={() => undefined}
          onFocus={() => undefined}
        />
        {classTimePicker === 'wheel' ? (
          <ClassTimeWheelPicker
            classTime={String(draft.classTime ?? '')}
            onClassTime={(classTime) => setDraft((current) => ({ ...current, classTime }))}
          />
        ) : null}
        {clock ? <p className="text-xs font-bold leading-5 text-apple-gray-700 md:col-span-2">{t(`前台時鐘：${clock}`, `Public clock: ${clock}`)}</p> : null}
        <Setting
          label={t('城市 / 地點', 'City / location')}
          current={publicPlace ? t(`前台地點：${publicPlace}`, `Public location: ${publicPlace}`) : undefined}
        >
          <input value={String(draft.location ?? '')} onChange={(event) => setDraft((current) => ({ ...current, location: event.target.value }))} className="apple-input" />
        </Setting>
        <CourseDataChoiceFields
            part="meeting"
            plain
            weekday=""
            classTime=""
            meetingPoint={String(draft.meetingPoint ?? '')}
            targetAudience=""
            focus=""
            classTimes={[]}
            meetingPoints={meetingPoints}
            onWeekday={() => undefined}
            onClassTime={() => undefined}
            onMeetingPoint={(meetingPoint) => setDraft((current) => ({ ...current, meetingPoint }))}
            onTargetAudience={() => undefined}
            onFocus={() => undefined}
          />
      </EditorGroup>

      <EditorGroup title={t('課程詳情上課地點', 'Class page location block')}>
        <CourseDataChoiceFields
            part="focus"
            plain
            weekday=""
            classTime=""
            meetingPoint=""
            targetAudience=""
            focus={String(draft.focus ?? '')}
            classTimes={[]}
            meetingPoints={[]}
            onWeekday={() => undefined}
            onClassTime={() => undefined}
            onMeetingPoint={() => undefined}
            onTargetAudience={() => undefined}
            onFocus={(focus) => setDraft((current) => ({ ...current, focus }))}
          />
        <div className="min-w-0 md:col-span-2">
          <span className="block text-sm font-black text-apple-gray-900">{t('課程週期', 'Class dates')}</span>
          <span className="mt-1 block text-xs font-bold leading-5 text-apple-gray-700">{t(`前台課程週期：${publicPeriod || '尚未填寫'}`, `Public dates: ${publicPeriod || 'Not filled in'}`)}</span>
          <div className="mt-2">
            <CoursePeriodDateFields period={String(draft.period ?? '')} seasonCode={seasonCode} onChange={(period) => setDraft((current) => ({ ...current, period }))} />
          </div>
        </div>
        <Setting label={t('開班提醒', 'Opening notice')} wide>
          <input value={String(draft.enrollmentNote ?? '')} onChange={(event) => setDraft((current) => ({ ...current, enrollmentNote: event.target.value }))} className="apple-input" placeholder={t('沒有提醒時可留空', 'Leave blank if there is no notice')} />
        </Setting>
      </EditorGroup>

      <EditorGroup title={t('報名頁', 'Registration page')}>
        <Setting label={t('班級名額', 'Class capacity')}>
          <input type="number" min={1} max={500} value={capacity} onChange={(event) => setCapacity(Number(event.target.value))} className="apple-input" />
        </Setting>
        <Setting label={t('費用說明', 'Fee note')}>
          <input value={String(draft.feeNote ?? '')} onChange={(event) => setDraft((current) => ({ ...current, feeNote: event.target.value }))} className="apple-input" />
        </Setting>
        <label className="flex items-start gap-3 md:col-span-2">
          <input type="checkbox" checked={draft.active !== false} onChange={(event) => setDraft((current) => ({ ...current, active: event.target.checked }))} className="mt-1 h-4 w-4" />
          <span className="block text-sm font-black text-apple-gray-900">{t('這門課程對外顯示', 'Show this class publicly')}</span>
        </label>
        <CourseRegistrationQuestionEditor plain value={draft.registrationQuestion} onChange={(registrationQuestion) => setDraft((current) => ({ ...current, registrationQuestion }))} />
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 md:col-span-2">
          <p className="text-sm font-black text-emerald-900">{t('報名方式：網站內建報名表', 'Registration: website form')}</p>
        </div>
      </EditorGroup>

      <EditorGroup title={t('報名計價', 'Registration pricing')}>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center md:col-span-2">
          <button type="button" onClick={onRebuildDates} className="apple-button-outline shrink-0 gap-2 px-4 py-2.5"><CalendarRange className="h-4 w-4" />{t('依課程週期重建日期', 'Rebuild dates from the class range')}</button>
        </div>
        <CourseSessionDayPicker plain period={String(draft.period ?? '')} seasonCode={seasonCode} sessionDates={billing.sessionDates} onChange={onSessionMark} />
        <details className="rounded-2xl border border-black/10 bg-apple-gray-50 md:col-span-2">
          <summary className="cursor-pointer px-4 py-3 text-sm font-black">{t('進階：手動修正收費日期', 'Advanced: edit billable dates manually')}</summary>
          <div className="px-4 pb-4">
            <textarea rows={7} value={billing.sessionDates.join('\n')} onChange={(event) => setBilling((current) => ({ ...current, scheduleReady: true, sessionDates: [...new Set(event.target.value.split(/[\s,，]+/).map((date) => date.trim()).filter(Boolean))].sort() }))} className="apple-input resize-y font-mono text-sm" aria-label={t('實際收費課次日期，每行一個', 'Billable session dates, one per line')} />
          </div>
        </details>
        <Setting label={t('舊生整季價格', 'Returning student full-season price')}>
          <input type="number" min={0} step={50} value={billing.returningFullPrice} onChange={(event) => setBilling((current) => ({ ...current, returningFullPrice: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('新生整季價格', 'New student full-season price')}>
          <input type="number" min={0} step={50} value={billing.newFullPrice} onChange={(event) => setBilling((current) => ({ ...current, newFullPrice: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('舊生插班每堂', 'Returning student late-entry rate')}>
          <input type="number" min={0} step={50} value={billing.returningLateRate} onChange={(event) => setBilling((current) => ({ ...current, returningLateRate: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('有推薦人插班每堂', 'Referred late-entry rate')}>
          <input type="number" min={0} step={50} value={billing.referredLateRate} onChange={(event) => setBilling((current) => ({ ...current, referredLateRate: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('無推薦人插班每堂', 'Standard late-entry rate')}>
          <input type="number" min={0} step={50} value={billing.standardLateRate} onChange={(event) => setBilling((current) => ({ ...current, standardLateRate: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('全期收費截止堂次', 'Full-season cutoff session')}>
          <input type="number" min={1} max={20} value={billing.regularUntilSessionNumber} onChange={(event) => setBilling((current) => ({ ...current, regularUntilSessionNumber: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('報價保留時數', 'Price lock hours')}>
          <input type="number" min={1} max={168} value={billing.priceLockHours} onChange={(event) => setBilling((current) => ({ ...current, priceLockHours: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <label className="flex items-start gap-3 md:col-span-2">
          <input type="checkbox" checked={billing.scheduleReady} onChange={(event) => setBilling((current) => ({ ...current, scheduleReady: event.target.checked }))} className="mt-1 h-4 w-4" />
          <span className="block text-sm font-black text-apple-gray-900">{t('啟用本班自動計價', 'Enable automatic pricing')}</span>
        </label>
      </EditorGroup>

      <EditorGroup title={t('簽到，不在官網', 'Check-in, not on the public site')}>
        <Setting label={t('簽到判定開始時間', 'Check-in start time')} wide>
          <input type="time" value={String(draft.startTime ?? '')} onChange={(event) => setDraft((current) => ({ ...current, startTime: event.target.value, timeZone: 'Asia/Taipei' }))} className="apple-input" />
        </Setting>
      </EditorGroup>

      <EditorGroup title={t('本課程教練', 'Class coaches')}>
        <div className="md:col-span-2">
          <h3 className="text-sm font-black text-apple-gray-900">{t('這一班的顯示順序', 'Display order for this class')}</h3>
          {selectedCoaches.length ? (
            <ol className="mt-2 space-y-2">
              {selectedCoaches.map((coachKey, index, keys) => {
                const coach = coaches.find((item) => item.coachKey === coachKey)
                const coachName = coach?.displayName || coachKey
                return (
                  <li key={coachKey} className="flex items-center gap-2 rounded-lg border border-black/10 bg-white px-3 py-2">
                    <span className="w-6 shrink-0 text-center text-xs font-black text-apple-gray-400">{index + 1}</span>
                    <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm font-bold text-apple-gray-900">
                      <input type="checkbox" checked onChange={() => onToggleCoach(coachKey, false)} className="h-4 w-4" />
                      <span className="min-w-0 truncate">{coachName}</span>
                    </label>
                    <button type="button" disabled={index === 0} aria-label={t(`上移${coachName}`, `Move ${coachName} up`)} onClick={() => onMoveCoach(coachKey, -1)} className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg border border-black/15 px-3 text-sm font-bold text-apple-gray-800 disabled:opacity-25">{t('上移', 'Move up')}</button>
                    <button type="button" disabled={index === keys.length - 1} aria-label={t(`下移${coachName}`, `Move ${coachName} down`)} onClick={() => onMoveCoach(coachKey, 1)} className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg border border-black/15 px-3 text-sm font-bold text-apple-gray-800 disabled:opacity-25">{t('下移', 'Move down')}</button>
                  </li>
                )
              })}
            </ol>
          ) : <p className="mt-2 text-sm leading-6 text-apple-gray-500">{t('尚未選擇教練。勾選下方教練後，就可以調整順序。', 'No coaches selected yet. Choose a coach below to set the order.')}</p>}
          <h3 className="mt-4 text-sm font-black text-apple-gray-900">{t('可加入這一班的教練', 'Coaches you can add')}</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {coaches.filter((coach) => coach.published && !selectedCoaches.includes(coach.coachKey)).map((coach) => (
              <label key={coach.coachKey} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-black/10 bg-white px-3 py-2 text-sm font-bold text-apple-gray-700">
                <input type="checkbox" checked={false} onChange={() => onToggleCoach(coach.coachKey, true)} className="h-4 w-4" />
                <span className="min-w-0 truncate">{coach.displayName}</span>
              </label>
            ))}
          </div>
        </div>
      </EditorGroup>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        <button type="button" onClick={onRestore} className="apple-button-outline gap-2 px-5 py-3"><Undo2 className="h-4 w-4" />{t('還原未儲存變更', 'Discard unsaved changes')}</button>
        <button type="button" onClick={onSave} className="apple-button-primary gap-2"><Save className="h-4 w-4" />{saveLabel}</button>
      </div>
      {message ? <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{message}</p> : null}
    </div>
  )
}

function EditorGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 max-w-full rounded-2xl border border-black/10 bg-[#fbfaf8]">
      <header className="border-b border-black/10 px-4 py-4 md:px-5">
        <h3 className="text-base font-black text-apple-gray-900">{title}</h3>
      </header>
      <div className="grid min-w-0 gap-4 p-4 md:grid-cols-2 md:items-start md:gap-x-6 md:gap-y-5 md:p-5">
        {children}
      </div>
    </section>
  )
}

function Setting({ label, current, wide = false, children }: { label: string; current?: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={wide ? 'block min-w-0 md:col-span-2' : 'block min-w-0'}>
      <span className="block text-sm font-black leading-5 text-apple-gray-900">{label}</span>
      {current ? <span className="mt-1 block text-xs font-bold leading-5 text-apple-gray-700">{current}</span> : null}
      <span className="mt-2 block min-w-0">{children}</span>
    </label>
  )
}
