'use client'

import { useEffect, useState } from 'react'
import { Loader2, Navigation } from 'lucide-react'

export type CoachGpsSelection = {
  locationLabel: string
  latitude: number | null
  longitude: number | null
  accuracyMeters: number | null
}

export default function CoachGpsCheckIn({
  groupName,
  locations,
  defaultLocation,
  busy,
  onCheckIn,
}: {
  groupName: string
  locations: readonly string[]
  defaultLocation: string
  busy: boolean
  onCheckIn: (selection: CoachGpsSelection) => void
}) {
  const presets = [...new Set([defaultLocation, ...locations].map((value) => value.trim()).filter(Boolean))]
  const [selected, setSelected] = useState(presets.includes(defaultLocation) ? defaultLocation : presets[0] ?? '')
  const [gps, setGps] = useState<'reading' | 'ready' | 'unavailable'>('reading')
  const [coords, setCoords] = useState<{ latitude: number; longitude: number; accuracyMeters: number | null } | null>(null)

  useEffect(() => {
    if (!navigator.geolocation) {
      setGps('unavailable')
      return
    }
    let active = true
    const timer = window.setTimeout(() => {
      if (active) setGps((current) => current === 'reading' ? 'unavailable' : current)
    }, 8000)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) return
        window.clearTimeout(timer)
        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: Number.isFinite(position.coords.accuracy) ? Math.round(position.coords.accuracy) : null,
        })
        setGps('ready')
      },
      () => {
        if (!active) return
        window.clearTimeout(timer)
        setGps('unavailable')
        setCoords(null)
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    )
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [])

  const gpsText = gps === 'reading'
    ? '正在取得 GPS'
    : gps === 'ready'
      ? '已取得 GPS，簽到時間由伺服器記錄。'
      : '尚未取得 GPS，將使用所選地點。簽到時間仍由伺服器記錄。'

  return (
    <div data-testid="coach-gps-checkin" className="grid gap-3">
      <fieldset>
        <legend className="mb-2 text-sm font-black text-black">簽到地點</legend>
        <div className="flex flex-wrap gap-2">
          {presets.map((location) => {
            const active = selected === location
            return (
              <label key={location} className={active
                ? 'inline-flex min-h-11 cursor-pointer items-center rounded-full bg-[#0d3b3a] px-4 text-sm font-black text-white'
                : 'inline-flex min-h-11 cursor-pointer items-center rounded-full border border-black/15 bg-white px-4 text-sm font-black text-[#0d3b3a]'}>
                <input
                  type="radio"
                  name={groupName}
                  value={location}
                  checked={active}
                  onChange={() => setSelected(location)}
                  className="sr-only"
                />
                {location}
              </label>
            )
          })}
        </div>
      </fieldset>
      <p className="flex items-start gap-2 text-sm font-semibold leading-6 text-apple-gray-700">
        <Navigation className="mt-0.5 h-4 w-4 shrink-0 text-[#176b67]" aria-hidden="true" />
        <span>{gpsText}</span>
      </p>
      <button
        type="button"
        disabled={busy || !selected}
        onClick={() => onCheckIn({
          locationLabel: selected,
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
          accuracyMeters: coords?.accuracyMeters ?? null,
        })}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#0d3b3a] px-5 py-3 text-base font-black text-white hover:bg-[#14534f] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" /> : null}
        GPS 簽到
      </button>
    </div>
  )
}
