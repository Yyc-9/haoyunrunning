'use client'

import { useState } from 'react'
import { attendanceVerification } from '@/lib/student-checkin'
import { GPS_CHECKIN_FAILED_MESSAGE } from '@/lib/class-session-plan'

export default function StudentSelfCheckIn({
  checked,
  open,
  busy,
  cancelled,
  coachStatus,
  onCheckIn,
}: {
  checked: boolean
  open: boolean
  busy: boolean
  cancelled: boolean
  coachStatus?: string
  onCheckIn: (latitude: number, longitude: number) => void
}) {
  const [gps, setGps] = useState<'idle' | 'reading' | 'failed'>('idle')

  function locate() {
    if (!navigator.geolocation) {
      setGps('failed')
      return
    }
    setGps('reading')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps('idle')
        onCheckIn(position.coords.latitude, position.coords.longitude)
      },
      () => setGps('failed'),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
    )
  }

  return (
    <div data-testid="student-self-checkin" className="mt-3 rounded-lg border border-black/10 bg-white p-3">
      <p className="text-xs font-bold text-apple-gray-700">{cancelled ? '本堂停課' : attendanceVerification(checked, coachStatus)}</p>
      <p className="mt-1 text-xs leading-5 text-apple-gray-500">自打卡只解鎖今天的訓練計劃，不算官方到課。官方到課以教練代打為準。開課前後各 15 分鐘可用 GPS 打卡。</p>
      {gps === 'failed' ? <p role="alert" className="mt-2 text-xs font-bold leading-5 text-red-700">{GPS_CHECKIN_FAILED_MESSAGE}</p> : null}
      {!checked && open ? (
        <button type="button" disabled={busy || gps === 'reading'} className="apple-button-primary mt-3 min-h-11 w-full sm:w-auto" onClick={locate}>
          {gps === 'reading' || busy ? '正在取得定位…' : gps === 'failed' ? '重新取得定位' : 'GPS 打卡並解鎖今天課表'}
        </button>
      ) : null}
      {checked ? <p className="mt-2 text-xs font-bold text-emerald-700">今天的訓練計劃已解鎖。</p> : null}
    </div>
  )
}
