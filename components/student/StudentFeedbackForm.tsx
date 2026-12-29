'use client'

import {
  Activity,
  CheckCircle2,
  HeartPulse,
  MessageSquareText,
  Route,
  Send,
  Timer,
} from 'lucide-react'

export type StudentFeedbackFormState = {
  distance: string
  duration: string
  pace: string
  heartRate: string
  rpe: number
  sleepQuality: string
  fatigueLevel: string
  painLocation: string
  completedOriginalPlan: string
  note: string
  screenshotName: string
  feeling: string
}

export function StudentFeedbackForm({
  isLoggedIn,
  feedback,
  language,
  submitted,
  submitError,
  isSubmitting,
  isLoading,
  updateField,
  handleSubmit,
}: {
  isLoggedIn: boolean
  feedback: StudentFeedbackFormState
  language: string
  submitted: boolean
  submitError: string
  isSubmitting: boolean
  isLoading: boolean
  updateField: (field: keyof StudentFeedbackFormState, value: string | number) => void
  handleSubmit: (event: React.FormEvent) => void
}) {
  return (
            <section id="feedback" className="apple-card scroll-mt-28 p-6 md:p-8">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-black text-white">
                  <MessageSquareText className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm text-apple-gray-500">完成後回報</p>
                  <h2 className="text-2xl font-black text-apple-gray-900">今日訓練感受</h2>
                </div>
              </div>

              {!isLoggedIn && (
                <div className="mb-5 rounded-3xl bg-amber-50 p-4 text-sm leading-6 text-amber-800">
                  請先登入報名信箱。登入後提交的訓練回饋才會同步給教練。
                </div>
              )}

              <form
                className="space-y-5"
                onSubmit={handleSubmit}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    { key: 'distance', label: '實際里程', placeholder: '填寫實際里程', icon: Route },
                    { key: 'duration', label: '完成時間', placeholder: '填寫完成時間', icon: Timer },
                    { key: 'pace', label: '平均配速', placeholder: '填寫平均配速', icon: Activity },
                    { key: 'heartRate', label: '平均心率', placeholder: '填寫平均心率', icon: HeartPulse },
                  ].map((field) => (
                    <label key={field.key} className="block">
                      <span className="mb-2 block text-sm font-semibold text-apple-gray-700">
                        {field.label}
                      </span>
                      <div className="relative">
                        <field.icon className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-apple-gray-400" />
                        <input
                          value={feedback[field.key as keyof typeof feedback] as string}
                          onChange={(event) =>
                            updateField(field.key as keyof typeof feedback, event.target.value)
                          }
                          placeholder={field.placeholder}
                          className="apple-input !pl-11"
                        />
                      </div>
                    </label>
                  ))}
                </div>

                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-apple-gray-700">
                    RPE 體感強度：{feedback.rpe}
                  </span>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={feedback.rpe}
                    onChange={(event) => updateField('rpe', Number(event.target.value))}
                    className="w-full"
                  />
                  <div className="mt-1 flex justify-between text-xs text-apple-gray-500">
                    <span>很輕鬆</span>
                    <span>剛剛好</span>
                    <span>非常吃力</span>
                  </div>
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-apple-gray-700">睡眠質量</span>
                    <select
                      value={feedback.sleepQuality}
                      onChange={(event) => updateField('sleepQuality', event.target.value)}
                      className="apple-input"
                    >
                      <option value="很好">很好</option>
                      <option value="普通">普通</option>
                      <option value="偏差">偏差</option>
                      <option value="很差">很差</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-apple-gray-700">疲勞程度</span>
                    <select
                      value={feedback.fatigueLevel}
                      onChange={(event) => updateField('fatigueLevel', event.target.value)}
                      className="apple-input"
                    >
                      <option value="輕鬆">輕鬆</option>
                      <option value="普通">普通</option>
                      <option value="偏疲勞">偏疲勞</option>
                      <option value="非常疲勞">非常疲勞</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-apple-gray-700">是否完成原計畫</span>
                    <select
                      value={feedback.completedOriginalPlan}
                      onChange={(event) => updateField('completedOriginalPlan', event.target.value)}
                      className="apple-input"
                    >
                      <option value="完成原計畫">完成原計畫</option>
                      <option value="部分完成">部分完成</option>
                      <option value="改為輕鬆跑">改為輕鬆跑</option>
                      <option value="未完成 / 休息">未完成 / 休息</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-apple-gray-700">疼痛 / 不適位置</span>
                    <input
                      value={feedback.painLocation}
                      onChange={(event) => updateField('painLocation', event.target.value)}
                      placeholder="例如：右小腿、左膝；沒有可留空"
                      className="apple-input"
                    />
                  </label>
                </div>

                <label className="block">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-apple-gray-700">訓練感受</span>
                  </div>
                  <textarea
                    value={feedback.feeling}
                    onChange={(event) => updateField('feeling', event.target.value)}
                    rows={5}
                    placeholder="填寫訓練感受"
                    className="apple-input resize-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-apple-gray-700">備註</span>
                  <textarea
                    value={feedback.note}
                    onChange={(event) => updateField('note', event.target.value)}
                    rows={3}
                    placeholder="例如：今天臨時加班、天氣很熱、補給不足等"
                    className="apple-input resize-none"
                  />
                </label>

                <label className="block rounded-3xl border border-dashed border-black/20 bg-white p-5">
                  <span className="mb-2 block text-sm font-semibold text-apple-gray-700">記錄跑步截圖檔名</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => updateField('screenshotName', event.target.files?.[0]?.name || '')}
                    aria-label="記錄跑步截圖檔名"
                    className="peer sr-only"
                  />
                  <span className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-black px-4 py-2 text-sm font-semibold text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-apple-blue">{language === 'en' ? 'Choose image' : '選擇圖片'}</span>
                  <span className="mt-2 block break-words text-sm text-apple-gray-600" translate={feedback.screenshotName ? 'no' : undefined}>{feedback.screenshotName || (language === 'en' ? 'No image selected' : '尚未選擇圖片')}</span>
                  <span className="mt-2 block text-xs leading-5 text-apple-gray-500">
                    選擇圖片僅記錄檔名，不會上傳圖片。請在上方填寫里程、配速與心率。
                  </span>
                </label>

                {submitted && (
                  <div className="flex items-start gap-3 rounded-3xl bg-green-50 p-4 text-green-800">
                    <CheckCircle2 className="mt-0.5 h-5 w-5" />
                    <p className="text-sm leading-6">
                      已提交。教練端的「今日待處理」會看到這筆回饋，並依照 RPE 與感受調整下一次課表。
                    </p>
                  </div>
                )}

                {submitError && (
                  <div className="rounded-3xl bg-red-50 p-4 text-sm leading-6 text-red-700">
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || isLoading}
                  className="apple-button-primary w-full gap-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {isSubmitting ? '提交中...' : '提交給教練'}
                </button>
              </form>
            </section>

  )
}
