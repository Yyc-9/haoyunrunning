'use client'

import {
  RETURNING_STUDENT_REFERRAL_REMINDER,
  registrationChannelOptions,
  type RegistrationChannelAnswer,
  type RegistrationChannelCoachOption,
  type RegistrationChannelId,
} from '@/lib/registration-channel'

type RegistrationChannelQuestionProps = {
  answer: RegistrationChannelAnswer
  coaches: RegistrationChannelCoachOption[]
  onChange: (answer: RegistrationChannelAnswer) => void
}

export default function RegistrationChannelQuestion({ answer, coaches, onChange }: RegistrationChannelQuestionProps) {
  function selectChannel(channel: RegistrationChannelId) {
    onChange({
      channel,
      coachKey: channel === 'coach_referral' ? answer.coachKey : '',
      coachName: channel === 'coach_referral' ? answer.coachName : '',
      referrerEmail: channel === 'returning_student_referral' ? answer.referrerEmail : '',
    })
  }

  return (
    <section className="rounded-lg border border-black/10 bg-white p-4 sm:p-5" aria-labelledby="registration-channel-title">
      <h3 id="registration-channel-title" className="text-lg font-black text-apple-gray-950">報名渠道</h3>
      <p className="mt-1 text-sm leading-6 text-apple-gray-600">請選擇你從哪裡得知好運跑班並前來報名。</p>

      <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-950" role="note">
        {RETURNING_STUDENT_REFERRAL_REMINDER}
      </div>

      <fieldset className="mt-4">
        <legend className="sr-only">報名渠道選項</legend>
        <div className="space-y-2">
          {registrationChannelOptions.map((option) => {
            const selected = answer.channel === option.id
            return (
              <label
                key={option.id}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-sm font-bold leading-6 ${selected ? 'border-blue-500 bg-blue-50 text-blue-900' : 'border-black/10'}`}
              >
                <input
                  type="radio"
                  name="registrationChannel"
                  checked={selected}
                  onChange={() => selectChannel(option.id)}
                  className="mt-1 h-4 w-4 accent-blue-600"
                />
                {option.label}
              </label>
            )
          })}
        </div>
      </fieldset>

      {answer.channel === 'coach_referral' ? (
        <label className="mt-4 block">
          <span className="mb-2 block text-sm font-black text-apple-gray-800">推薦教練<span className="ml-1 text-red-500">*</span></span>
          <select
            className="apple-input min-h-12"
            value={answer.coachKey}
            onChange={(event) => {
              const coach = coaches.find((item) => item.coachKey === event.target.value)
              onChange({
                ...answer,
                coachKey: coach?.coachKey ?? '',
                coachName: coach?.displayName ?? '',
              })
            }}
          >
            <option value="">請選擇教練名字</option>
            {coaches.map((coach) => (
              <option key={coach.coachKey} value={coach.coachKey}>{coach.displayName}</option>
            ))}
          </select>
        </label>
      ) : null}

      {answer.channel === 'returning_student_referral' ? (
        <label className="mt-4 block">
          <span className="mb-2 block text-sm font-black text-apple-gray-800">舊生電子郵件<span className="ml-1 text-red-500">*</span></span>
          <input
            type="email"
            inputMode="email"
            autoCapitalize="none"
            value={answer.referrerEmail}
            onChange={(event) => onChange({ ...answer, referrerEmail: event.target.value })}
            className="apple-input min-h-12"
            placeholder="請填推薦舊生的好運跑班報名信箱"
          />
          <span className="mt-2 block text-xs leading-5 text-apple-gray-500">所有新生皆可享推薦優惠；推薦資格會以舊生名單或已確認入帳的報名記錄自動核對。</span>
        </label>
      ) : null}
    </section>
  )
}
