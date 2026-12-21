'use client'

import type { ReactNode } from 'react'
import { CalendarRange, Save, Undo2 } from 'lucide-react'
import CourseRegistrationQuestionEditor from '@/components/admin/CourseRegistrationQuestionEditor'
import { CourseScheduleBadgeFields } from '@/components/admin/CourseScheduleBadgeFields'
import { CourseDataChoiceFields, CoursePeriodDateFields, CourseSessionDayPicker } from '@/components/admin/CourseDataEntry'
import { APP_TIME_ZONE_LABEL } from '@/lib/app-time'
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
      <EditorGroup
        title={t('課程詳情頂部', 'Top of the class page')}
        where={t('這一組在該班課程詳情頁最上方的灰卡。', 'This group is the gray card at the top of the class page.')}
      >
        <label className="flex items-start gap-3 md:col-span-2">
          <input type="checkbox" checked={draft.includeSeasonInName !== false} onChange={(event) => setDraft((current) => ({ ...current, includeSeasonInName: event.target.checked }))} className="mt-1 h-4 w-4" />
          <span>
            <span className="block text-sm font-black text-apple-gray-900">{t('課程名稱自動加上年份與季度', 'Prefix the class name with the year and quarter')}</span>
            <span className="mt-1 block text-xs font-semibold leading-5 text-apple-gray-500">{t('讀出這一季時加在班名前。課程詳情標題、報名頁標題與首頁課程卡用這個班名。非常規課程可取消。', 'Added when this season is loaded. The class page title, registration title, and homepage card use that name. Turn it off for a special class.')}</span>
          </span>
        </label>
        <Setting
          label={t('課程名稱', 'Class name')}
          where={t('課程詳情頂部標題、頁首、報名頁標題、首頁課程卡與團隊頁班名。班名裡的「週四」會原樣出現，不會改成「星期四」。', 'Class page title, page header, registration title, homepage card, and team-page class name. A saved 「週四」 stays 「週四」.')}
          current={t(`前台標題：${name || '尚未填寫'}`, `Public title: ${name || 'Not filled in'}`)}
        >
          <input value={name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} className="apple-input" />
        </Setting>
        <Setting
          label={t('季度英文小標', 'Season English eyebrow')}
          where={t('課程詳情標題上方的小字。留白則依季度產生。', 'The small line above the class page title. Leave blank to use the season.')}
          current={t(`前台小標：${String(draft.customCampaignLabel || '').trim() || courseSeasonCampaignLabel(seasonCode) || '尚未產生'}`, `Public eyebrow: ${String(draft.customCampaignLabel || '').trim() || courseSeasonCampaignLabel(seasonCode) || 'Not generated'}`)}
        >
          <input value={String(draft.customCampaignLabel ?? '')} placeholder={courseSeasonCampaignLabel(seasonCode)} onChange={(event) => setDraft((current) => ({ ...current, customCampaignLabel: event.target.value, campaignLabel: event.target.value || courseSeasonCampaignLabel(seasonCode) }))} className="apple-input" />
        </Setting>
        <Setting
          label={t('課程主標語', 'Class headline')}
          where={t('課程詳情標題下方那一行，也是這頁的網頁說明。', 'The line under the class page title, and the page description.')}
          wide
        >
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
            whereAudience={t('課程詳情灰卡、首頁課程卡與預覽窗、報名頁頁首與第一步。', 'The gray card, homepage cards and preview, and the registration page header and first step.')}
          />
        <Setting
          label={t('本期訓練重點', 'Training highlights')}
          where={t('只出現在課程詳情灰卡，每行一項，最多三項。', 'Only the gray card on the class page. One item per line, up to three.')}
          wide
        >
          <textarea rows={4} value={(draft.trainingItems ?? []).join('\n')} onChange={(event) => setDraft((current) => ({ ...current, trainingItems: event.target.value.split('\n').slice(0, 3) }))} className="apple-input resize-y" />
        </Setting>
      </EditorGroup>

      <EditorGroup
        title={t('課表卡片', 'Timetable card')}
        where={t('這一組在訓練課程頁的課表卡片。手機直排，電腦是七日欄。', 'This group is the timetable card. Phones stack the days; desktop uses seven columns.')}
      >
        <Setting
          label={t('課表顯示名稱', 'Timetable name')}
          where={t('只出現在課表卡片標題。留白時自動拿掉年份與季度。報名與考勤仍用完整班名。', 'Only the timetable card title. A blank name drops the year and quarter. Registration and attendance keep the full name.')}
          current={t(`前台卡片標題：${timetable || '尚未填寫'}`, `Public card title: ${timetable || 'Not filled in'}`)}
          wide
        >
          <input value={String(draft.timetableName ?? '')} onChange={(event) => setDraft((current) => ({ ...current, timetableName: event.target.value }))} className="apple-input" maxLength={180} placeholder={t('留白時自動隱藏年份與季度，例如週四新莊初階班', 'Leave blank to hide the year and quarter, for example Thursday Xinzhuang Beginner Class')} />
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
          whereWeekday={t('決定課表放在星期幾。課程詳情「上課星期」、報名頁與首頁顯示同一個「週四」。課表欄位標題寫成「星期四」。', 'Chooses the timetable day. The class page, registration page, and homepage show the same 「週四」. The timetable column title is written as Thursday.')}
          whereTime={t(`課表、課程詳情與報名頁只顯示時鐘。前台時鐘：${clock || '尚未選擇'}。括號裡的時長不印在官網，用來估算課堂結束。`, `The timetable, class page, and registration page show only the clock. Public clock: ${clock || 'Not selected'}. The length in parentheses is not printed; it estimates when class ends.`)}
        />
        <Setting
          label={t('城市 / 地點', 'City / location')}
          where={t('課表卡片、城市篩選、課程詳情「上課地點」、報名頁與首頁。臺北會顯示成臺北市。', 'Timetable card, city filter, class-page location, registration page, and homepage. 台北 is shown as 台北市.')}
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
            whereMeeting={t('課表卡片地點的後半、課程詳情集合點、報名頁地點。常用田徑場在最上面，其他公共田徑場依縣市排列，也可以搜尋或手填。', 'The second half of the timetable location, the class-page meeting point, and the registration location. Frequent tracks are first. Other public tracks are grouped by county, and you can search or type another place.')}
          />
      </EditorGroup>

      <EditorGroup
        title={t('課程詳情上課地點', 'Class page location block')}
        where={t('這一組在課程詳情灰卡下面的深色區塊。', 'This group is the dark block under the gray card on the class page.')}
      >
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
            whereFocus={t('課程詳情集合點下方。首頁預覽窗，以及報名頁的「訓練重點」。', 'Under the meeting point on the class page, in the homepage preview, and as Training focus on the registration page.')}
          />
        <div className="min-w-0 md:col-span-2">
          <span className="block text-sm font-black text-apple-gray-900">{t('課程週期', 'Class dates')}</span>
          <span className="mt-1 block text-xs font-semibold leading-5 text-apple-gray-500">{t('課程詳情「課程週期」與報名頁日期。有收費課次時，前台依那些日期重排，並保留停課日。', 'The class-page date range and the registration dates. When billable sessions exist, the public line is rebuilt from those dates and keeps the closures.')}</span>
          <span className="mt-1 block text-xs font-bold leading-5 text-apple-gray-700">{t(`前台課程週期：${publicPeriod || '尚未填寫'}`, `Public dates: ${publicPeriod || 'Not filled in'}`)}</span>
          <div className="mt-2">
            <CoursePeriodDateFields period={String(draft.period ?? '')} seasonCode={seasonCode} onChange={(period) => setDraft((current) => ({ ...current, period }))} />
          </div>
          <span className="mt-2 block text-xs font-semibold leading-5 text-apple-gray-500">{t('停課日期不用打在這裡，到下方計價設定點選即可。', 'Do not type closure dates here. Mark them in the pricing dates below.')}</span>
        </div>
        <Setting
          label={t('開班提醒', 'Opening notice')}
          where={t('只在課程詳情深色區塊，有字才顯示「開班提醒」。不在頂部灰卡，也不在報名頁。', 'Only the dark block on the class page, and only when it has text. It is not in the gray card or on the registration page.')}
          wide
        >
          <input value={String(draft.enrollmentNote ?? '')} onChange={(event) => setDraft((current) => ({ ...current, enrollmentNote: event.target.value }))} className="apple-input" placeholder={t('沒有提醒時可留空', 'Leave blank if there is no notice')} />
        </Setting>
      </EditorGroup>

      <EditorGroup
        title={t('報名頁', 'Registration page')}
        where={t('這一組在該班報名頁。費用句子由下方計價算出，不印出這一欄的原文。', 'This group is the class registration page. The fee sentence comes from the pricing below, not from the note typed here.')}
      >
        <Setting
          label={t('班級名額', 'Class capacity')}
          where={t('報名頁寫「本班名額」。只有週六臺北早鳥班的課程詳情會另外寫出名額與五人門檻。', 'The registration page says the class capacity. Only the Saturday Taipei early class also prints seats and the five-person minimum on its class page.')}
        >
          <input type="number" min={1} max={500} value={capacity} onChange={(event) => setCapacity(Number(event.target.value))} className="apple-input" />
        </Setting>
        <Setting
          label={t('費用說明', 'Fee note')}
          where={t('官網不顯示這欄原文。課表、課程詳情與報名頁的費用句子改由計價算出。', 'The public site does not print this text. The timetable, class page, and registration page use the calculated fee sentence.')}
        >
          <input value={String(draft.feeNote ?? '')} onChange={(event) => setDraft((current) => ({ ...current, feeNote: event.target.value }))} className="apple-input" />
        </Setting>
        <label className="flex items-start gap-3 md:col-span-2">
          <input type="checkbox" checked={draft.active !== false} onChange={(event) => setDraft((current) => ({ ...current, active: event.target.checked }))} className="mt-1 h-4 w-4" />
          <span>
            <span className="block text-sm font-black text-apple-gray-900">{t('這門課程對外顯示', 'Show this class publicly')}</span>
            <span className="mt-1 block text-xs font-semibold leading-5 text-apple-gray-500">{t('取消後，首頁、課表、課程詳情與報名頁都不會列出這班。', 'When off, the homepage, timetable, class page, and registration page omit this class.')}</span>
          </span>
        </label>
        <CourseRegistrationQuestionEditor plain value={draft.registrationQuestion} onChange={(registrationQuestion) => setDraft((current) => ({ ...current, registrationQuestion }))} />
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 md:col-span-2">
          <p className="text-sm font-black text-emerald-900">{t('報名方式：網站內建報名表', 'Registration: website form')}</p>
          <p className="mt-1 text-sm leading-6 text-emerald-800">{t('發布後，「立即報名」會進入本課程的網站報名頁。', 'After publishing, Register opens this class’s website registration page.')}</p>
        </div>
      </EditorGroup>

      <EditorGroup
        title={t('報名計價', 'Registration pricing')}
        where={t('這些數字用來算出課表、課程詳情與報名頁的費用。頁面上不逐欄印出欄位名稱。', 'These numbers calculate the fee on the timetable, class page, and registration page. The field names are not printed.')}
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center md:col-span-2">
          <p className="text-sm leading-6 text-apple-gray-600">{t('實際收費課次決定插班堂數。課程開始後，學員要選本期計費起始課次。點選不會重算價格。', 'Billable dates set the late-entry count. After class begins, a student picks a first billable session. Tapping does not recalculate prices.')}</p>
          <button type="button" onClick={onRebuildDates} className="apple-button-outline shrink-0 gap-2 px-4 py-2.5"><CalendarRange className="h-4 w-4" />{t('依課程週期重建日期', 'Rebuild dates from the class range')}</button>
        </div>
        <CourseSessionDayPicker plain period={String(draft.period ?? '')} seasonCode={seasonCode} sessionDates={billing.sessionDates} onChange={onSessionMark} />
        <details className="rounded-2xl border border-black/10 bg-apple-gray-50 md:col-span-2">
          <summary className="cursor-pointer px-4 py-3 text-sm font-black">{t('進階：手動修正收費日期', 'Advanced: edit billable dates manually')}</summary>
          <div className="px-4 pb-4">
            <textarea rows={7} value={billing.sessionDates.join('\n')} onChange={(event) => setBilling((current) => ({ ...current, scheduleReady: true, sessionDates: [...new Set(event.target.value.split(/[\s,，]+/).map((date) => date.trim()).filter(Boolean))].sort() }))} className="apple-input resize-y font-mono text-sm" aria-label={t('實際收費課次日期，每行一個', 'Billable session dates, one per line')} />
          </div>
        </details>
        <Setting label={t('舊生整季價格', 'Returning student full-season price')} where={t('只用於報名計價。舊生在全期截止堂次前用這個整季價。課表上的新學員估算不用這欄。', 'Registration pricing only. Returning students starting on or before the cutoff pay this. The public new-student estimate does not use it.')}>
          <input type="number" min={0} step={50} value={billing.returningFullPrice} onChange={(event) => setBilling((current) => ({ ...current, returningFullPrice: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('新生整季價格', 'New student full-season price')} where={t('課表、課程詳情與報名頁的新學員估算，在整季計價時用這個數字。', 'The new-student estimate on the timetable, class page, and registration page uses this during full-season pricing.')}>
          <input type="number" min={0} step={50} value={billing.newFullPrice} onChange={(event) => setBilling((current) => ({ ...current, newFullPrice: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('舊生插班每堂', 'Returning student late-entry rate')} where={t('只用於報名計價。舊生超過截止堂次後按堂計，不超過舊生整季價。', 'Registration pricing only. Returning students after the cutoff pay per session, capped by the full-season price.')}>
          <input type="number" min={0} step={50} value={billing.returningLateRate} onChange={(event) => setBilling((current) => ({ ...current, returningLateRate: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('有推薦人插班每堂', 'Referred late-entry rate')} where={t('只用於報名計價。新生推薦人核對通過，且超過截止堂次後使用。', 'Registration pricing only. Used for a new student with a verified referral after the cutoff.')}>
          <input type="number" min={0} step={50} value={billing.referredLateRate} onChange={(event) => setBilling((current) => ({ ...current, referredLateRate: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('無推薦人插班每堂', 'Standard late-entry rate')} where={t('課表與課程詳情在插班期間的新學員每堂估算用這個數字。', 'The public new-student per-session estimate during late entry uses this number.')}>
          <input type="number" min={0} step={50} value={billing.standardLateRate} onChange={(event) => setBilling((current) => ({ ...current, standardLateRate: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('全期收費截止堂次', 'Full-season cutoff session')} where={t('不印在官網。從此堂次（含）之前用整季價，之後用插班每堂價。', 'Not printed. Sessions up to and including this one use the full-season price. Later starts use the per-session rate.')}>
          <input type="number" min={1} max={20} value={billing.regularUntilSessionNumber} onChange={(event) => setBilling((current) => ({ ...current, regularUntilSessionNumber: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <Setting label={t('報價保留時數', 'Price lock hours')} where={t('不印時數本身。報名頁費用下方寫「此金額保留至」那個時間。', 'The hour count is not printed. The registration page says the quote is held until a time.')}>
          <input type="number" min={1} max={168} value={billing.priceLockHours} onChange={(event) => setBilling((current) => ({ ...current, priceLockHours: Number(event.target.value) }))} className="apple-input" />
        </Setting>
        <label className="flex items-start gap-3 md:col-span-2">
          <input type="checkbox" checked={billing.scheduleReady} onChange={(event) => setBilling((current) => ({ ...current, scheduleReady: event.target.checked }))} className="mt-1 h-4 w-4" />
          <span>
            <span className="block text-sm font-black text-apple-gray-900">{t('啟用本班自動計價', 'Enable automatic pricing')}</span>
            <span className="mt-1 block text-xs font-semibold leading-5 text-apple-gray-500">{t('關掉後，課表、課程詳情與報名頁不顯示自動費用，報名也無法計價。', 'When off, the timetable, class page, and registration page hide the calculated fee, and registration cannot price the class.')}</span>
          </span>
        </label>
      </EditorGroup>

      <EditorGroup
        title={t('簽到，不在官網', 'Check-in, not on the public site')}
        where={t('這一欄不出現在官網課表、課程詳情或報名頁。', 'This field is not on the public timetable, class page, or registration page.')}
      >
        <Setting
          label={t('簽到判定開始時間', 'Check-in start time')}
          where={t(`固定使用台灣時間（${APP_TIME_ZONE_LABEL}）。供教練到課簽到，以及學員簽到何時開放。官網上課時間用的是課表那欄的時鐘。`, `Taiwan time (${APP_TIME_ZONE_LABEL}). Used for coach check-in and when student check-in opens. The public class clock is the timetable time.`)}
          wide
        >
          <input type="time" value={String(draft.startTime ?? '')} onChange={(event) => setDraft((current) => ({ ...current, startTime: event.target.value, timeZone: 'Asia/Taipei' }))} className="apple-input" />
        </Setting>
      </EditorGroup>

      <EditorGroup
        title={t('本課程教練', 'Class coaches')}
        where={t('出現在課程詳情「本課程教練」，以及報名頁第一步。這個順序只屬於這一班。', 'Shown under Class coaches on the class page and on the first registration step. This order belongs to this class only.')}
      >
        <div className="md:col-span-2">
          <p className="text-xs leading-5 text-apple-gray-500">{t('勾選要帶這門課的教練，再用上移、下移排好前台順序。團隊頁的「儲存教練排序」不會改它。照片、姓名與介紹仍由超級管理員統一維護。按下儲存後才會更新前台。', 'Choose the coaches, then move them to set the public order. Saving coach order on the team page does not change it. Photos, names, and bios stay with the super administrator. The public page updates after you save.')}</p>
          <h3 className="mt-4 text-sm font-black text-apple-gray-900">{t('這一班的顯示順序', 'Display order for this class')}</h3>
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

function EditorGroup({ title, where, children }: { title: string; where: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-black/10 bg-[#fbfaf8]">
      <header className="border-b border-black/10 px-4 py-4 md:px-5">
        <h3 className="text-base font-black text-apple-gray-900">{title}</h3>
        <p className="mt-1 text-sm leading-6 text-apple-gray-500">{where}</p>
      </header>
      <div className="grid gap-4 p-4 md:grid-cols-2 md:items-start md:gap-x-6 md:gap-y-5 md:p-5">
        {children}
      </div>
    </section>
  )
}

function Setting({ label, where, current, wide = false, children }: { label: string; where: string; current?: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={wide ? 'block min-w-0 md:col-span-2' : 'block min-w-0'}>
      <span className="block text-sm font-black leading-5 text-apple-gray-900">{label}</span>
      <span className="mt-1 block text-xs font-semibold leading-5 text-apple-gray-500">{where}</span>
      {current ? <span className="mt-1 block text-xs font-bold leading-5 text-apple-gray-700">{current}</span> : null}
      <span className="mt-2 block">{children}</span>
    </label>
  )
}
