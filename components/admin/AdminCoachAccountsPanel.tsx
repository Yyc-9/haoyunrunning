'use client'

import { Loader2, ShieldCheck } from 'lucide-react'
import AdminCoachCreator from '@/components/admin/AdminCoachCreator'
import { formatAdminDate as formatDate } from '@/components/admin/admin-dashboard-format'
import type { AdminCoachAccount, AdminDashboardPayload } from '@/lib/admin-dashboard-types'

function ListsPending() {
  return (
    <div role="status" className="apple-card flex flex-col items-center p-10 text-center text-sm font-semibold text-apple-gray-600">
      <Loader2 className="mb-3 h-5 w-5 animate-spin text-apple-gray-500" />
      正在讀取名單...
    </div>
  )
}

export function AdminCoachAccountsPanel({
  language,
  data,
  runAction,
  updatingId,
  selectedCoachAccountKey,
  setSelectedCoachAccountKey,
  selectedCoachAccountEmail,
  setSelectedCoachAccountEmail,
  registerCoachAccount,
  availableCoachAccountProfiles,
  enabledCoachAccountCount,
  pendingCoachAccountCount,
  coachQuery,
  setCoachQuery,
  coachStatusFilter,
  setCoachStatusFilter,
  filteredCoachAccounts,
}: {
  language: string
  data: AdminDashboardPayload
  runAction: (id: string, action: Record<string, unknown>) => Promise<boolean>
  updatingId: string
  selectedCoachAccountKey: string
  setSelectedCoachAccountKey: (value: string) => void
  selectedCoachAccountEmail: string
  setSelectedCoachAccountEmail: (value: string) => void
  registerCoachAccount: () => void
  availableCoachAccountProfiles: Array<{ coachKey: string; displayName: string; verificationEmail: string }>
  enabledCoachAccountCount: number
  pendingCoachAccountCount: number
  coachQuery: string
  setCoachQuery: (value: string) => void
  coachStatusFilter: 'all' | 'enabled' | 'pending' | 'disabled'
  setCoachStatusFilter: (value: 'all' | 'enabled' | 'pending' | 'disabled') => void
  filteredCoachAccounts: AdminCoachAccount[]
}) {
  return (
    <>
            <section className="apple-card overflow-hidden">
              <div className="p-5"><AdminCoachCreator runAction={runAction} /></div>
              {data.details === 'pending' ? <ListsPending /> : <>
              <div className="border-b border-black/10 bg-apple-gray-100 p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                  <div>
                    <p className="text-xs font-black tracking-wide text-apple-gray-500">教練</p>
                    <h2 className="mt-1 text-xl font-black text-apple-gray-900">教練帳號</h2>
                    <p className="mt-1 max-w-3xl text-sm leading-6 text-apple-gray-600">管理員只需登記既有公開教練資料的登入信箱；已註冊帳號會在信箱已驗證後原子連結，未註冊者會等首次登入，不會替他建立帳號或寄送郵件。</p>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-black">
                      <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-800">已啟用 {enabledCoachAccountCount}</span>
                      <span className="rounded-full bg-amber-100 px-3 py-1.5 text-amber-800">待啟用 {pendingCoachAccountCount}</span>
                      <span className="rounded-full bg-black/5 px-3 py-1.5 text-apple-gray-700">共 {data.coachAccounts.length} 筆登記</span>
                    </div>
                  </div>
                  <div className="grid min-w-0 gap-2 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_auto] lg:min-w-[560px]">
                    <select
                      value={selectedCoachAccountKey}
                      onChange={(event) => {
                        const coachKey = event.target.value
                        const profile = availableCoachAccountProfiles.find((item) => item.coachKey === coachKey)
                        setSelectedCoachAccountKey(coachKey)
                        setSelectedCoachAccountEmail(profile?.verificationEmail ?? '')
                      }}
                      className="apple-input min-w-0 bg-white py-2.5 text-sm"
                      aria-label="選擇要登記的公開教練身份"
                    >
                      <option value="">{availableCoachAccountProfiles.length ? '選擇要登記的教練' : '目前沒有待登記的公開教練'}</option>
                      {availableCoachAccountProfiles.map((profile) => (
                        <option key={profile.coachKey} value={profile.coachKey}>{profile.displayName}</option>
                      ))}
                    </select>
                    <input
                      type="email"
                      value={selectedCoachAccountEmail}
                      onChange={(event) => setSelectedCoachAccountEmail(event.target.value)}
                      placeholder="教練登入信箱"
                      className="apple-input min-w-0 bg-white py-2.5 text-sm"
                      aria-label="教練登入信箱"
                    />
                    <button
                      type="button"
                      onClick={registerCoachAccount}
                      disabled={!selectedCoachAccountKey || !selectedCoachAccountEmail.trim() || updatingId === 'register-coach-account'}
                      className="apple-button-primary gap-2 whitespace-nowrap px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {updatingId === 'register-coach-account' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                      登記教練帳號
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-b border-black/10 p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                  <div>
                    <h2 className="text-xl font-black text-apple-gray-900">已登記帳號</h2>
                    <p className="mt-1 text-sm text-apple-gray-600">名冊會顯示全部已登記信箱，包括尚未註冊、尚未驗證及明確停用的帳號。停用不會因日後登入自動恢復。</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[minmax(220px,1fr)_150px] lg:w-[520px]">
                    <input
                      value={coachQuery}
                      onChange={(event) => setCoachQuery(event.target.value)}
                      placeholder="搜尋姓名、信箱或課程"
                      className="apple-input"
                    />
                    <select
                      value={coachStatusFilter}
                      onChange={(event) => setCoachStatusFilter(event.target.value as typeof coachStatusFilter)}
                      className="apple-input"
                      aria-label="篩選教練帳號狀態"
                    >
                      <option value="all">全部狀態</option>
                      <option value="enabled">已啟用</option>
                      <option value="pending">待啟用</option>
                      <option value="disabled">已停用</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-black/10">
                {filteredCoachAccounts.map((account) => {
                  const isLegacy = account.id.startsWith('legacy:')
                  const statusLabel = account.status === 'enabled' ? '教練已啟用' : account.status === 'disabled' ? '已停用' : '待啟用'
                  const statusClass = account.status === 'enabled' ? 'bg-emerald-50 text-emerald-700' : account.status === 'disabled' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
                  return (
                    <article key={account.id} className="p-4 sm:p-5">
                      <div className="grid gap-4 xl:grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)_minmax(220px,1.1fr)_minmax(190px,auto)] xl:items-center">
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-3 xl:block">
                            <div className="min-w-0">
                              <h3 className="truncate font-black text-apple-gray-900">{account.name}</h3>
                              <p className="mt-1 truncate text-sm text-apple-gray-500">{account.email || '未提供信箱'}</p>
                            </div>
                            <span className={'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ' + statusClass}>{statusLabel}</span>
                          </div>
                          <p className="mt-2 text-xs text-apple-gray-500">{account.registered === null ? '帳號狀態暫不可查' : account.registered ? (account.emailConfirmed ? '已註冊 · 信箱已驗證' : '已註冊 · 等待信箱驗證') : '尚未註冊，等待首次登入'}{account.role === 'admin' ? ' · 管理員權限保留' : ''}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-3 rounded-xl bg-apple-gray-50 p-3 text-sm">
                          <div><p className="text-xs font-bold text-apple-gray-400">綁定學員</p><p className="mt-1 font-black text-apple-gray-900">{account.boundStudentCount} 位</p></div>
                          <div><p className="text-xs font-bold text-apple-gray-400">建立時間</p><p className="mt-1 text-xs font-semibold leading-5 text-apple-gray-700">{formatDate(account.createdAt, language)}</p></div>
                          <div className="col-span-2"><p className="text-xs font-bold text-apple-gray-400">負責課程</p><p className="mt-1 break-words font-semibold leading-5 text-apple-gray-700">{account.courses || '暫無資料'}</p></div>
                        </div>
                        <label className="block min-w-0">
                          <span className="mb-2 block text-xs font-bold text-apple-gray-500">公開教練身份</span>
                          <select
                            value={account.publicCoachKey}
                            disabled={account.status !== 'enabled' || !account.profileId || isLegacy || updatingId === 'coach-profile-' + account.profileId}
                            onChange={(event) => runAction('coach-profile-' + account.profileId, { action: 'link_coach_public_profile', userId: account.profileId, coachKey: event.target.value })}
                            className="apple-input w-full min-w-0 py-2.5 text-sm disabled:opacity-50"
                            aria-label={language === 'en' ? `Set the public coach profile for ${account.name}` : '設定 ' + account.name + ' 的公開教練身份'}
                          >
                            <option value="">尚未連結</option>
                            {data.coachPublicProfiles.map((profile) => <option key={profile.coachKey} value={profile.coachKey}>{profile.displayName}{profile.ownerProfileId && profile.ownerProfileId !== account.profileId ? '（已連結其他帳號）' : ''}</option>)}
                          </select>
                        </label>
                        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
                          {account.role === 'admin' ? (
                            <button type="button" disabled className="w-full rounded-xl border border-black/10 bg-apple-gray-100 px-4 py-2.5 text-sm font-bold text-apple-gray-500">保留管理員權限（不可停用）</button>
                          ) : isLegacy ? (
                            <p className="rounded-xl bg-apple-gray-50 px-4 py-2.5 text-center text-xs font-semibold leading-5 text-apple-gray-500">完成資料庫登記後可管理狀態</p>
                          ) : account.status === 'disabled' ? (
                            <button type="button" disabled={updatingId === account.id} onClick={() => runAction(account.id, { action: 'set_coach_account_status', allowlistId: account.id, enabled: true })} className="w-full rounded-xl bg-black px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">重新啟用</button>
                          ) : (
                            <button type="button" disabled={updatingId === account.id} onClick={() => void runAction(account.id, { action: 'set_coach_account_status', allowlistId: account.id, enabled: false })} className="w-full rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 disabled:cursor-not-allowed disabled:opacity-40">停用教練帳號</button>
                          )}
                          {account.status === 'pending' && account.registered && account.emailConfirmed && !isLegacy ? (
                            <button type="button" disabled={updatingId === 'activate-' + account.id} onClick={() => runAction('activate-' + account.id, { action: 'set_coach_account_status', allowlistId: account.id, enabled: true })} className="w-full rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800 disabled:cursor-not-allowed disabled:opacity-40">檢查並啟用</button>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
              {filteredCoachAccounts.length === 0 ? <div className="p-8 text-center text-sm font-semibold text-apple-gray-500">目前沒有符合條件的教練帳號。</div> : null}
              </>}
            </section>
    </>
  )
}
