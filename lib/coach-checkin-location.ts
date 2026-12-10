export type CoachCheckInPlace = {
  locationLabel: string
  latitude: number | null
  longitude: number | null
  accuracyMeters: number | null
  source: 'gps' | 'preset'
}

function cleanLabel(value: unknown) {
  return typeof value === 'string' ? value.trim().replaceAll('臺', '台').slice(0, 80) : ''
}

function finiteCoordinate(value: unknown, min: number, max: number) {
  const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : Number.NaN
  if (!Number.isFinite(number) || number < min || number > max) return null
  return number
}

/**
 * 教練簽到不接受自由輸入。地點必須是本季課表上的預設地點；
 * 對不上時改用這一堂自己的地點。GPS 只在座標有效時一併保存。
 */
export function normalizeCoachCheckInPlace(input: {
  requestedLabel: unknown
  sessionLocation: string
  presetLocations: readonly string[]
  latitude: unknown
  longitude: unknown
  accuracyMeters: unknown
}): CoachCheckInPlace | null {
  const presets = [...new Set([input.sessionLocation, ...input.presetLocations].map(cleanLabel).filter(Boolean))]
  const requested = cleanLabel(input.requestedLabel)
  const sessionLocation = cleanLabel(input.sessionLocation)
  const locationLabel = presets.includes(requested) ? requested : sessionLocation
  if (!locationLabel) return null

  const latitude = finiteCoordinate(input.latitude, -90, 90)
  const longitude = finiteCoordinate(input.longitude, -180, 180)
  const hasGps = latitude !== null && longitude !== null
  const accuracy = finiteCoordinate(input.accuracyMeters, 0, 100_000)
  return {
    locationLabel,
    latitude: hasGps ? latitude : null,
    longitude: hasGps ? longitude : null,
    accuracyMeters: hasGps ? accuracy : null,
    source: hasGps ? 'gps' : 'preset',
  }
}

export function readStoredCheckInPlace(snapshot: unknown): CoachCheckInPlace | null {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return null
  const place = (snapshot as { checkInPlace?: unknown }).checkInPlace
  if (!place || typeof place !== 'object' || Array.isArray(place)) return null
  const record = place as Partial<CoachCheckInPlace>
  return normalizeCoachCheckInPlace({
    requestedLabel: record.locationLabel,
    sessionLocation: typeof record.locationLabel === 'string' ? record.locationLabel : '',
    presetLocations: typeof record.locationLabel === 'string' ? [record.locationLabel] : [],
    latitude: record.latitude,
    longitude: record.longitude,
    accuracyMeters: record.accuracyMeters,
  })
}
