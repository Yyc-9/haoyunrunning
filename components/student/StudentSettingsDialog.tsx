'use client'

import { Settings } from 'lucide-react'

type ProfileForm = { name: string; phone: string; pb: string }

export function StudentSettingsDialog({
  open,
  email,
  profileForm,
  settingsMessage,
  settingsError,
  isSavingSettings,
  onClose,
  onChange,
  onSubmit,
}: {
  open: boolean
  email: string | undefined
  profileForm: ProfileForm
  settingsMessage: string
  settingsError: string
  isSavingSettings: boolean
  onClose: () => void
  onChange: (field: keyof ProfileForm, value: string) => void
  onSubmit: (event: React.FormEvent) => void
}) {
  if (!open) return null
  return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-settings-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              onClose()
            }
          }}
        >
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl md:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-apple-blue">Account settings</p>
                <h2 id="student-settings-title" className="mt-1 text-2xl font-black text-apple-gray-900">
                  設定
                </h2>
                <p className="mt-2 text-sm leading-6 text-apple-gray-600">
                  這裡只放影響訓練溝通的資料，儲存後會同步給教練端查看。
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-xl leading-none text-apple-gray-500 transition hover:bg-apple-gray-100 hover:text-apple-gray-900"
                aria-label="關閉設定"
              >
                ×
              </button>
            </div>

            <div className="mb-5 rounded-2xl bg-apple-gray-100 px-4 py-3 text-sm text-apple-gray-600">
              登入信箱：{email || '-'}
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-apple-gray-700">姓名</span>
                  <input
                    value={profileForm.name}
                    onChange={(event) => onChange('name', event.target.value)}
                    className="apple-input"
                    placeholder="你的稱呼"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-apple-gray-700">手機 / 聯絡方式</span>
                  <input
                    value={profileForm.phone}
                    onChange={(event) => onChange('phone', event.target.value)}
                    className="apple-input"
                    placeholder="方便教練聯絡"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-apple-gray-700">目前 PB</span>
                  <input
                    value={profileForm.pb}
                    onChange={(event) => onChange('pb', event.target.value)}
                    className="apple-input"
                    placeholder="目前 PB"
                  />
                </label>
              </div>

              {settingsMessage && (
                <p className="rounded-2xl bg-green-50 p-3 text-sm font-semibold text-green-800">
                  {settingsMessage}
                </p>
              )}
              {settingsError && (
                <p className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700">
                  {settingsError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="apple-button-outline px-6 py-2.5 text-sm"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={isSavingSettings}
                  className="apple-button-primary gap-2 px-6 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Settings className="h-4 w-4" />
                  {isSavingSettings ? '儲存中...' : '儲存設定'}
                </button>
              </div>
            </form>
          </div>
        </div>
  )
}
