'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, Inbox, RefreshCw, Search } from 'lucide-react'
import { useLanguage } from '@/app/language-context'
import CoachSubNav from '@/components/CoachSubNav'
import { coachEmergencyContact, emergencyContactColumns, emergencyContactTable, type CoachEmergencyContact } from '@/lib/coach-emergency-contacts'

function recordLabel(state: string, english: boolean) {
  if (state === 'cancelled') return english ? 'Cancelled' : '已取消'
  if (state === 'duplicate') return english ? 'Duplicate registration' : '重複報名'
  return ''
}
import { rosterCsv } from '@/lib/enrollment-export'
import { supabase } from '@/lib/supabase'

export default function CoachSignupsClient({ previewContacts }: { previewContacts?: CoachEmergencyContact[] } = {}) {
  const { language } = useLanguage()
  const en = language === 'en'
  const [contacts, setContacts] = useState<CoachEmergencyContact[]>(previewContacts ?? [])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(!previewContacts)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      const session = supabase ? (await supabase.auth.getSession()).data.session : null
      if (!session) throw new Error('Missing session')
      const response = await fetch('/api/signup-leads?source=course_payment&view=emergency_contacts', {
        headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store',
      })
      const payload = await response.json()
      if (!response.ok || !Array.isArray(payload.leads)) throw new Error('Unable to load contacts')
      setContacts(payload.leads.map(coachEmergencyContact))
    } catch {
      setContacts([])
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (!previewContacts) void load() }, [load, previewContacts])
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    return contacts.filter(contact => emergencyContactColumns.some(([key]) => contact[key].toLocaleLowerCase().includes(term)) || recordLabel(contact.record_state, en).toLocaleLowerCase().includes(term))
  }, [contacts, en, query])

  function download() {
    const table = emergencyContactTable(filtered, en)
    const url = URL.createObjectURL(new Blob([rosterCsv(table.headers, table.rows)], { type: 'text/csv;charset=utf-8;' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `haoyun-emergency-contacts-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="min-h-screen bg-apple-gray-50 pt-24">
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:pb-10 lg:px-8">
      <CoachSubNav />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-apple-gray-900 sm:text-3xl">{en ? 'Emergency contacts' : '緊急聯絡人'}</h1>
          <p className="mt-2 max-w-3xl text-base text-apple-gray-600">{en ? 'Call from the buttons on a phone. The wider layout keeps the same contacts in a table. A person in more than one class or season stays as separate rows, labeled with the class and season.' : '窄螢幕直接撥打。寬螢幕改成表格。同一人若報名不同班級或不同季度，會各列一筆，並標出班級、季度與報名日期。'}</p>
        </div>
        <button onClick={download} disabled={loading || failed || !filtered.length} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
          <Download className="h-4 w-4" />{en ? 'Export CSV' : '匯出 CSV'}
        </button>
      </div>
      <div className="mb-6 flex gap-3">
        <label className="relative flex-1">
          <span className="sr-only">{en ? 'Search contacts' : '搜尋聯絡人'}</span>
          <Search className="absolute left-3 top-3.5 h-5 w-5 text-apple-gray-500" />
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder={en ? 'Search name, class, season, phone, email or LINE ID' : '搜尋姓名、班級、季度、電話、信箱或 LINE ID'} className="min-h-12 w-full rounded-lg border border-apple-gray-200 bg-white py-3 pl-10 pr-3 text-base" />
        </label>
        <button onClick={() => void load()} disabled={loading} aria-label={en ? 'Refresh contacts' : '重新整理聯絡人'} className="flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-apple-gray-200 bg-white disabled:opacity-40"><RefreshCw className="h-5 w-5" /></button>
      </div>
      {failed ? <p role="alert" className="rounded-lg bg-red-50 p-4 text-base text-red-700">{en ? 'Unable to load contacts. Check your sign-in and refresh to retry.' : '讀取聯絡資料失敗，請確認登入狀態並重新整理。'}</p>
        : loading ? <p role="status" className="py-12 text-center text-base text-apple-gray-600">{en ? 'Loading emergency contacts…' : '讀取緊急聯絡資料中…'}</p>
        : !filtered.length ? <div className="rounded-xl bg-white p-12 text-center text-apple-gray-600"><Inbox className="mx-auto mb-3 h-8 w-8" /><p>{en ? 'No matching contacts' : '沒有符合條件的聯絡人'}</p></div>
        : <>
          <div className="space-y-3 md:hidden">{filtered.map(contact => (
            <article key={contact.id} className="rounded-2xl border border-apple-gray-200 bg-white p-4">
              <h2 className="text-lg font-black" translate="no">{contact.name || (en ? 'Unnamed student' : '未填姓名')}{recordLabel(contact.record_state, en) ? <span className="ml-2 align-middle text-xs font-bold text-apple-gray-500">{recordLabel(contact.record_state, en)}</span> : null}</h2>
              <p className="mt-1 text-sm font-bold text-apple-gray-700" translate="no">{[contact.season_name, contact.course_name].filter(Boolean).join(' · ') || (en ? 'Class not recorded' : '未標示班級')}</p>
              {contact.registered_on && <p className="mt-1 text-xs text-apple-gray-500">{en ? 'Registered' : '報名日期'} {contact.registered_on}</p>}
              <p className="mt-1 text-sm text-apple-gray-500" translate="no">{contact.emergency_contact_name || (en ? 'No emergency contact name' : '未填緊急聯絡人')}</p>
              <div className="mt-4 grid grid-cols-1 gap-2">
                {contact.phone ? <a href={`tel:${contact.phone}`} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-black px-4 text-sm font-black text-white">{en ? 'Call student' : '撥給學員'} · {contact.phone}</a> : <p className="rounded-xl bg-apple-gray-50 px-4 py-3 text-sm">{en ? 'No student phone' : '未填學員電話'}</p>}
                {contact.emergency_contact_phone ? <a href={`tel:${contact.emergency_contact_phone}`} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-black px-4 text-sm font-black">{en ? 'Call emergency contact' : '撥給緊急聯絡人'} · {contact.emergency_contact_phone}</a> : <p className="rounded-xl bg-apple-gray-50 px-4 py-3 text-sm">{en ? 'No emergency phone' : '未填緊急聯絡電話'}</p>}
              </div>
            </article>
          ))}</div>
          <div className="hidden overflow-x-auto rounded-2xl border border-apple-gray-200 bg-white md:block">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-apple-gray-50 text-left">
                <tr>{emergencyContactColumns.map(([, zh, english]) => <th key={zh} className="px-4 py-3 font-black">{en ? english : zh}</th>)}</tr>
              </thead>
              <tbody>
                {filtered.map(contact => (
                  <tr key={contact.id} className="border-t border-black/5">
                    {emergencyContactColumns.map(([key]) => <td key={key} className="px-4 py-3 align-top" translate="no">{key === 'name'
                      ? <>{contact.name || (en ? 'Unnamed student' : '未填姓名')}{recordLabel(contact.record_state, en) ? <span className="mt-1 block text-xs font-bold text-apple-gray-500">{recordLabel(contact.record_state, en)}</span> : null}</>
                      : (contact[key] || (en ? 'Not provided' : '未填寫'))}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>}
      </section>
    </div>
  )
}
