'use client'

import { Globe2, MapPin, Plus, Trash2, Trophy } from 'lucide-react'
import RaceResultUpload from '@/components/RaceResultUpload'
import { formatRaceDate, worldRaceCatalog, type RaceCatalogItem } from '@/components/student/student-race-catalog'
import type { StudentRace } from '@/lib/supabase'

type CustomRace = {
  raceName: string
  location: string
  country: string
  raceDate: string
  distance: string
}

export function StudentRaceGoalsPanel({
  language,
  studentRaces,
  selectedRaceId,
  setSelectedRaceId,
  setRaceError,
  setRaceMessage,
  handleAddRace,
  isAddingRace,
  isCustomRace,
  customRace,
  updateCustomRace,
  selectedCatalogRace,
  raceMessage,
  raceError,
  handleRemoveRace,
}: {
  language: string
  studentRaces: StudentRace[]
  selectedRaceId: string
  setSelectedRaceId: (value: string) => void
  setRaceError: (value: string) => void
  setRaceMessage: (value: string) => void
  handleAddRace: () => void
  isAddingRace: boolean
  isCustomRace: boolean
  customRace: CustomRace
  updateCustomRace: (field: keyof CustomRace, value: string) => void
  selectedCatalogRace: RaceCatalogItem
  raceMessage: string
  raceError: string
  handleRemoveRace: (raceId: string) => void
}) {
  return (
  <article id="goals" className="apple-card scroll-mt-28 p-6 md:p-8">
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-apple-blue">Global race goals</p>
        <h2 className="mt-1 text-2xl font-black text-apple-gray-900">我的目標賽事</h2>
        <p className="mt-2 text-sm leading-6 text-apple-gray-600">
          中籤後把賽事加入面板，教練之後可以圍繞目標比賽調整訓練節奏。
        </p>
      </div>
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-black text-white">
        <Trophy className="h-6 w-6" />
      </div>
    </div>

    {studentRaces.length > 0 ? (
      <div className="mb-6 space-y-3">
        {studentRaces.map((race) => (
          <div key={race.id} className="rounded-2xl border border-black/10 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-apple-gray-900">{race.race_name}</h3>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-apple-gray-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {race.location}{race.country ? ', ' + race.country : ''}
                  </span>
                  <span>{formatRaceDate(race.race_date, language)}</span>
                  <span>{race.distance || '距離待確認'}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveRace(race.id)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white text-apple-gray-600 transition hover:bg-red-50 hover:text-red-600"
                aria-label="移除賽事"
                title="移除賽事"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
              已中籤
            </div>
          </div>
        ))}
      </div>
    ) : (
      <div className="mb-6 rounded-3xl border border-dashed border-black/15 bg-white p-6 text-center">
        <Globe2 className="mx-auto mb-3 h-8 w-8 text-apple-gray-400" />
        <p className="font-bold text-apple-gray-900">還沒有目標賽事</p>
        <p className="mt-2 text-sm leading-6 text-apple-gray-600">選擇一個全球賽事，或手動輸入你已中籤的比賽。</p>
      </div>
    )}

    <div className="rounded-3xl bg-apple-gray-100 p-4">
      <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-apple-gray-700">選擇賽事</span>
          <select
            value={selectedRaceId}
            onChange={(event) => {
              setSelectedRaceId(event.target.value)
              setRaceError('')
              setRaceMessage('')
            }}
            className="apple-input bg-white"
          >
            {worldRaceCatalog.map((race) => (
              <option key={race.id} value={race.id}>
                {race.raceName} · {race.location}
              </option>
            ))}
            <option value="custom">自訂其他賽事</option>
          </select>
        </label>

        <button
          type="button"
          onClick={handleAddRace}
          disabled={isAddingRace}
          className="apple-button-primary gap-2 px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          {isAddingRace ? '添加中...' : '加入面板'}
        </button>
      </div>

      {isCustomRace ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input value={customRace.raceName} onChange={(event) => updateCustomRace('raceName', event.target.value)} placeholder="賽事名稱" className="apple-input bg-white" />
          <input value={customRace.distance} onChange={(event) => updateCustomRace('distance', event.target.value)} placeholder="距離" className="apple-input bg-white" />
          <input value={customRace.location} onChange={(event) => updateCustomRace('location', event.target.value)} placeholder="城市" className="apple-input bg-white" />
          <input value={customRace.country} onChange={(event) => updateCustomRace('country', event.target.value)} placeholder="國家 / 地區" className="apple-input bg-white" />
          <input type="date" value={customRace.raceDate} onChange={(event) => updateCustomRace('raceDate', event.target.value)} className="apple-input bg-white sm:col-span-2" />
        </div>
      ) : (
        <div className="mt-4 rounded-2xl bg-white p-4 text-sm leading-6 text-apple-gray-600">
          {selectedCatalogRace.location}, {selectedCatalogRace.country} · {formatRaceDate(selectedCatalogRace.raceDate, language)} · {selectedCatalogRace.distance}
        </div>
      )}

      {raceMessage && <p className="mt-4 rounded-2xl bg-green-50 p-3 text-sm font-semibold text-green-800">{raceMessage}</p>}
      {raceError && <p className="mt-4 rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700">{raceError}</p>}
    </div>
    <div className="mt-4">
      <RaceResultUpload />
    </div>
  </article>
  )
}
