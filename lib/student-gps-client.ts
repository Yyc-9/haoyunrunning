import { validStudentGps } from '@/lib/attendance-mark'
import { studentGpsFailureMessage } from '@/lib/student-checkin'

export { studentGpsFailureMessage }

export async function readStudentGps() {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error(studentGpsFailureMessage)
  }
  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error(studentGpsFailureMessage)), {
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 0,
    })
  })
  if (!validStudentGps(position.coords.latitude, position.coords.longitude)) {
    throw new Error(studentGpsFailureMessage)
  }
  return { latitude: position.coords.latitude, longitude: position.coords.longitude }
}
