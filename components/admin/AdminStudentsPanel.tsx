'use client'

import Link from 'next/link'
import { confirmAdminWorkspaceChange } from '@/lib/admin-unsaved-changes'
import AdminStudentEditor from '@/components/admin/AdminStudentEditor'
import { formatAdminDate as formatDate } from '@/components/admin/admin-dashboard-format'
import { paymentOrderStatusLabels, type PaymentOrderStatus } from '@/lib/payment'
import type { AdminStudent } from '@/lib/admin-dashboard-types'

const statusLabels = paymentOrderStatusLabels['zh-TW']

export function AdminStudentsPanel({
  language,
  filteredStudents,
  studentQuery,
  setStudentQuery,
  studentPlanFilter,
  setStudentPlanFilter,
  editingStudentId,
  setEditingStudentId,
  loadDashboard,
  renderStudentBindingControls,
}: {
  language: string
  filteredStudents: AdminStudent[]
  studentQuery: string
  setStudentQuery: (value: string) => void
  studentPlanFilter: 'all' | 'enabled' | 'missing'
  setStudentPlanFilter: (value: 'all' | 'enabled' | 'missing') => void
  editingStudentId: string
  setEditingStudentId: (value: string) => void
  loadDashboard: (background?: boolean) => Promise<boolean>
  renderStudentBindingControls: (student: AdminStudent) => React.ReactNode
}) {
  return (
    <>
            <section className="apple-card overflow-hidden">
              {editingStudentId ? <div className="space-y-3 border-b p-5"><button type="button" className="apple-button-outline" onClick={() => { if (confirmAdminWorkspaceChange()) setEditingStudentId('') }}>關閉學員編輯</button><AdminStudentEditor key={editingStudentId} studentId={editingStudentId} onSaved={async () => { await loadDashboard(true) }} /></div> : null}
              <div className="border-b border-black/10 p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                  <div>
                    <h2 className="text-xl font-black text-apple-gray-900">學員管理</h2>
                    <p className="mt-1 text-sm text-apple-gray-600">顯示所有學員、綁定教練、匯款狀態、課表狀態與最近訓練回饋。</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[minmax(220px,1fr)_160px] lg:w-[520px]">
                    <input
                      value={studentQuery}
                      onChange={(event) => setStudentQuery(event.target.value)}
                      placeholder="搜尋姓名、信箱、教練或課程"
                      className="apple-input"
                    />
                    <select
                      value={studentPlanFilter}
                      onChange={(event) => setStudentPlanFilter(event.target.value as typeof studentPlanFilter)}
                      className="apple-input"
                    >
                      <option value="all">全部課表</option>
                      <option value="enabled">已開通</option>
                      <option value="missing">未開通</option>
                    </select>
                  </div>
                </div>
              </div>
              <p className="border-b border-black/10 px-5 py-3 text-sm leading-6 text-apple-gray-600">
                如需調整任課教練，請到季度管理修改班級；臨時代班請在「出勤與代班」處理。
                <Link href="/coach/attendance" className="apple-button-outline ml-3">全班點名管理</Link>
              </p>
              <div className="divide-y divide-black/10 md:hidden">
                {filteredStudents.map((student) => (
                  <article key={student.id} className="space-y-5 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="font-black text-apple-gray-900"><button type="button" className="underline" onClick={() => { if (confirmAdminWorkspaceChange()) setEditingStudentId(student.id) }}>{student.name}</button></h3>
                        <p className="mt-1 break-all text-sm leading-6 text-apple-gray-600">{student.email || '未提供信箱'}</p>
                      </div>
                      <span className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${student.planEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                        {student.planEnabled ? '課表已開通' : '課表未開通'}
                      </span>
                    </div>

                    <dl className="grid gap-4 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-bold text-apple-gray-500">綁定教練</dt>
                        <dd className="mt-1 leading-6 text-apple-gray-800">{student.boundCoachNames || '尚未綁定'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold text-apple-gray-500">報名課程</dt>
                        <dd className="mt-1 leading-6 text-apple-gray-800">{student.program || student.paymentCourse || '尚無課程'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold text-apple-gray-500">匯款狀態</dt>
                        <dd className="mt-2">
                          <span className="inline-flex whitespace-nowrap rounded-full bg-apple-gray-100 px-3 py-1 text-xs font-bold text-apple-gray-700">
                            {statusLabels[student.paymentStatus as PaymentOrderStatus] || student.paymentStatus}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold text-apple-gray-500">最近回饋</dt>
                        <dd className="mt-1 tabular-nums text-apple-gray-700">{formatDate(student.lastFeedbackAt, language)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold text-apple-gray-500">建立時間</dt>
                        <dd className="mt-1 tabular-nums text-apple-gray-700">{formatDate(student.createdAt, language)}</dd>
                      </div>
                    </dl>

                    <div>
                      <p className="mb-2 text-xs font-bold text-apple-gray-500">綁定操作</p>
                      {renderStudentBindingControls(student)}
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-x-auto md:block" role="region" aria-label="學員管理表格" tabIndex={0}>
                <table className="w-full min-w-[1520px] table-fixed text-left text-sm">
                  <colgroup>
                    <col className="w-[120px]" />
                    <col className="w-[210px]" />
                    <col className="w-[160px]" />
                    <col className="w-[210px]" />
                    <col className="w-[170px]" />
                    <col className="w-[120px]" />
                    <col className="w-[160px]" />
                    <col className="w-[180px]" />
                    <col className="w-[190px]" />
                  </colgroup>
                  <thead className="bg-apple-gray-100 text-apple-gray-600">
                    <tr>
                      {['姓名', '信箱', '綁定教練', '報名課程', '匯款狀態', '課表', '最近回饋', '建立時間', '綁定操作'].map((header) => (
                        <th key={header} className="whitespace-nowrap px-4 py-3 font-bold">{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10">
                    {filteredStudents.map((student) => (
                      <tr key={student.id} className="align-top">
                        <td className="break-words px-4 py-4 leading-6 font-bold text-apple-gray-900"><button type="button" className="underline" onClick={() => { if (confirmAdminWorkspaceChange()) setEditingStudentId(student.id) }}>{student.name}</button><button type="button" className="mt-2 block text-xs text-apple-blue" onClick={() => { if (confirmAdminWorkspaceChange()) setEditingStudentId(student.id) }}>編輯資料與備註</button></td>
                        <td className="truncate px-4 py-4 text-apple-gray-600" title={student.email || undefined}>{student.email || '-'}</td>
                        <td className="px-4 py-4 leading-6 text-apple-gray-700">{student.boundCoachNames || '尚未綁定'}</td>
                        <td className="px-4 py-4 leading-6 text-apple-gray-600">{student.program || student.paymentCourse || '-'}</td>
                        <td className="px-4 py-4">
                          <span className="inline-flex whitespace-nowrap rounded-full bg-apple-gray-100 px-3 py-1 text-xs font-bold text-apple-gray-700">
                            {statusLabels[student.paymentStatus as PaymentOrderStatus] || student.paymentStatus}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${student.planEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                            {student.planEnabled ? '已開通' : '未開通'}
                          </span>
                        </td>
                        <td className="whitespace-normal break-words px-4 py-4 leading-6 tabular-nums text-apple-gray-600">{formatDate(student.lastFeedbackAt, language)}</td>
                        <td className="whitespace-normal break-words px-4 py-4 leading-6 tabular-nums text-apple-gray-600">{formatDate(student.createdAt, language)}</td>
                        <td className="px-4 py-4">
                          {renderStudentBindingControls(student)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredStudents.length === 0 ? (
                <div className="p-8 text-center text-sm font-semibold text-apple-gray-500">
                  沒有符合條件的學員。
                </div>
              ) : null}
            </section>
    </>
  )
}
