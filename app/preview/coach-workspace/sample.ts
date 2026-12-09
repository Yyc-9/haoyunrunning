import type { CoachRosterPayload } from '@/lib/coach-roster'
import type { CoachEmergencyContact } from '@/lib/coach-emergency-contacts'

export function taipeiToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

export const sampleRoster: CoachRosterPayload = {
  seasons: [{ id: 'q4', code: '2026-Q4', name: '2026 第四季', status: 'enrolling', isCurrent: true }],
  selectedSeasonId: 'q4',
  courses: [{
    id: 'early',
    slug: 'hsinchu-morning-run-wednesday',
    name: '2026Q4週三新竹早鳥班',
    isOwn: false,
    registeredCount: 2,
    students: [
      { id: 'sample-1', name: '範例學員甲', visibility: 'name_only' },
      { id: 'sample-2', name: '範例學員乙', visibility: 'name_only' },
    ],
  }],
}

export function sampleDuty(today: string) {
  return {
    viewerId: 'preview-admin',
    serverTime: `${today}T07:39:00.000Z`,
    items: [{
      id: 'preview-duty',
      seasonStatus: 'enrolling',
      courseSeasonCourseId: 'early',
      courseName: '2026Q4週三新竹早鳥班',
      location: '新竹市',
      sessionDate: today,
      startTime: '17:27',
      scheduledCoachId: 'other-coach',
      scheduledCoachName: '範例任課教練',
      actualCoachId: 'other-coach',
      actualCoachName: '範例任課教練',
      coachRole: 'coach' as const,
      leaveStatus: 'none' as const,
      leaveReason: '',
      substituteCoachId: '',
      substituteCoachName: '',
      substituteResponse: 'none' as const,
      adminStatus: 'not_required' as const,
      attendanceState: 'upcoming',
      checkedInAt: '',
      punctuality: '' as const,
      canViewCheckIn: false,
      canCheckIn: false,
      checkInOpensAt: '',
      canRequestLeave: false,
      canRespondSubstitute: false,
      managedByAdmin: true,
      isCancelled: false,
    }],
  }
}

export function sampleAttendance(today: string) {
  return {
    includesEveryOperatingClass: true,
    courses: [
      {
        seasonId: 'q1',
        seasonName: '2027 第一季',
        seasonCode: '2027-Q1',
        seasonStatus: 'draft',
        isCurrentSeason: false,
        courseSeasonCourseId: 'draft-monday',
        courseSlug: 'zhubei-night-run-monday',
        courseName: '2027Q1週一竹北夜跑班',
        weekday: '週一',
        location: '新竹縣',
        meetingPoint: '新竹縣',
        startTime: '19:00',
        sessionDates: ['2027-01-04'],
      },
      {
        seasonId: 'q4',
        seasonName: '2026 第四季',
        seasonCode: '2026-Q4',
        seasonStatus: 'enrolling',
        isCurrentSeason: true,
        courseSeasonCourseId: 'early',
        courseSlug: 'hsinchu-morning-run-wednesday',
        courseName: '2026Q4週三新竹早鳥班',
        weekday: '週三',
        location: '新竹市',
        meetingPoint: '新竹市',
        startTime: '17:27',
        sessionDates: [today],
      },
      {
        seasonId: 'q4',
        seasonName: '2026 第四季',
        seasonCode: '2026-Q4',
        seasonStatus: 'enrolling',
        isCurrentSeason: true,
        courseSeasonCourseId: 'taipei',
        courseSlug: 'taipei-night-run-wednesday',
        courseName: '2026Q4週三台北夜跑班',
        weekday: '週三',
        location: '台北市',
        meetingPoint: '台北市',
        startTime: '18:57',
        sessionDates: [today],
      },
    ],
    enrollments: [
      {
        id: 'sample-1',
        season_id: 'q4',
        course_season_course_id: 'early',
        course_slug: 'hsinchu-morning-run-wednesday',
        home_course_name: '2026Q4週三新竹早鳥班',
        name: '範例學員甲',
        email: 'sample-a@example.invalid',
        status: 'approved',
        billing_start_session_date: null,
        prior_attendance_claimed: false,
        attendance_verification_status: 'unverified',
        emergency_contact_name: '範例聯絡人',
        emergency_contact_phone: '0900-000-001',
      },
      {
        id: 'sample-2',
        season_id: 'q4',
        course_season_course_id: 'early',
        course_slug: 'hsinchu-morning-run-wednesday',
        home_course_name: '2026Q4週三新竹早鳥班',
        name: '範例學員乙',
        email: 'sample-b@example.invalid',
        status: 'approved',
        billing_start_session_date: null,
        prior_attendance_claimed: false,
        attendance_verification_status: 'unverified',
        emergency_contact_name: '',
        emergency_contact_phone: '',
      },
    ],
    attendance: [],
    checkins: [],
    makeups: [],
    cancellations: [],
  }
}

export const sampleContacts: CoachEmergencyContact[] = [
  {
    id: 'sample-1',
    name: '範例學員甲',
    phone: '0912-000-001',
    email: 'sample-a@example.invalid',
    emergency_contact_name: '範例聯絡人',
    emergency_contact_phone: '0922-000-001',
    line_id: 'sample-line',
  },
  {
    id: 'sample-2',
    name: '範例學員乙',
    phone: '0912-000-002',
    email: 'sample-b@example.invalid',
    emergency_contact_name: '範例家屬',
    emergency_contact_phone: '0922-000-002',
    line_id: '',
  },
]
