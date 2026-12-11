import type { CoachRosterCourse, CoachRosterPayload, OwnRosterStudent } from '@/lib/coach-roster'
import type { CoachEmergencyContact } from '@/lib/coach-emergency-contacts'

export function taipeiToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

function sampleStudent(id: string, name: string, phone: string, emergencyName: string, emergencyPhone: string): OwnRosterStudent {
  return {
    id, name, visibility: 'own', status: 'approved', email: `${id}@example.invalid`, goal: '建立每週跑步習慣', pb: '',
    registrationStatus: 'active', hasFormalAccess: false, recentFeedback: [],
    fields: [
      { label: '電話', value: phone },
      { label: '緊急聯絡人', value: emergencyName },
      { label: '緊急聯絡電話', value: emergencyPhone },
    ],
  }
}

function sampleCourse(id: string, name: string, students: OwnRosterStudent[]): CoachRosterCourse {
  return {
    id, slug: id, name, isOwn: true, registeredCount: students.length, students,
    paymentCounts: { approved: students.length, pending_review: 0, pending_transfer: 0, rejected: 0 },
  }
}

const coachCourses = [
  sampleCourse('early', '2026Q4週三新竹早鳥班', [
    sampleStudent('sample-1', '範例學員甲', '0912-000-001', '範例聯絡人', '0922-000-001'),
    sampleStudent('sample-2', '範例學員乙', '0912-000-002', '範例家屬', '0922-000-002'),
  ]),
]

export const sampleCoachRoster: CoachRosterPayload = {
  access: 'coach',
  seasons: [{ id: 'q4', code: '2026-Q4', name: '2026 第四季', status: 'enrolling', isCurrent: true }],
  selectedSeasonId: 'q4',
  courses: coachCourses,
}

export const sampleAdminRoster: CoachRosterPayload = {
  access: 'admin',
  seasons: [{ id: 'q4', code: '2026-Q4', name: '2026 第四季', status: 'enrolling', isCurrent: true }],
  selectedSeasonId: 'q4',
  courses: [
    ...coachCourses,
    sampleCourse('taipei', '2026Q4週三台北夜跑班', [
      sampleStudent('sample-3', '範例學員丙', '0912-000-003', '範例緊急聯絡人', '0922-000-003'),
    ]),
  ],
}

export const sampleRoster = sampleCoachRoster

function sampleDutyItem(partial: {
  id: string
  courseSeasonCourseId: string
  courseName: string
  location: string
  sessionDate: string
  startTime: string
  attendanceState: string
  canCheckIn?: boolean
}) {
  return {
    id: partial.id,
    seasonStatus: 'enrolling',
    courseSeasonCourseId: partial.courseSeasonCourseId,
    courseName: partial.courseName,
    location: partial.location,
    sessionDate: partial.sessionDate,
    startTime: partial.startTime,
    scheduledCoachId: 'preview-coach',
    scheduledCoachName: '範例教練',
    actualCoachId: 'preview-coach',
    actualCoachName: '範例教練',
    coachRole: 'coach' as const,
    leaveStatus: 'none' as const,
    leaveReason: '',
    substituteCoachId: '',
    substituteCoachName: '',
    substituteResponse: 'none' as const,
    adminStatus: 'not_required' as const,
    attendanceState: partial.attendanceState,
    checkedInAt: '',
    punctuality: '' as const,
    checkInPlace: null,
    canViewCheckIn: true,
    canCheckIn: partial.canCheckIn ?? false,
    checkInOpensAt: '',
    canRequestLeave: true,
    canRespondSubstitute: false,
    managedByAdmin: false,
    isCancelled: false,
  }
}

export function sampleDuty(today: string) {
  return {
    viewerId: 'preview-coach',
    serverTime: `${today}T01:00:00.000Z`,
    items: [
      sampleDutyItem({
        id: 'preview-hsinchu',
        courseSeasonCourseId: 'early',
        courseName: '2026Q4週三新竹早鳥班',
        location: '新竹市',
        sessionDate: today,
        startTime: '06:30',
        attendanceState: 'check_in_open',
        canCheckIn: true,
      }),
      sampleDutyItem({
        id: 'preview-taipei',
        courseSeasonCourseId: 'taipei',
        courseName: '2026Q4週三台北夜跑班',
        location: '台北市',
        sessionDate: today,
        startTime: '19:30',
        attendanceState: 'upcoming',
      }),
    ],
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
    attendance: [
      {
        id: 'sample-attendance-1',
        course_season_course_id: 'early',
        session_date: today,
        enrollment_id: 'sample-1',
        status: 'present' as const,
        note: '',
        marked_at: `${today}T01:00:00.000Z`,
        updated_at: `${today}T01:00:00.000Z`,
      },
    ],
    checkins: [
      {
        enrollment_id: 'sample-2',
        course_season_course_id: 'early',
        session_date: today,
        checked_in_at: `${today}T01:05:00.000Z`,
      },
    ],
    makeups: [],
    cancellations: [],
  }
}

function sampleContact(id: string, name: string, phone: string, courseName: string, seasonName: string, registeredOn: string): CoachEmergencyContact {
  return {
    id, name, phone, email: `${id}@example.invalid`, course_name: courseName, season_name: seasonName, registered_on: registeredOn,
    emergency_contact_name: '範例聯絡人', emergency_contact_phone: '0922-000-001', line_id: id === 'sample-1' ? 'sample-line' : '', record_state: 'active',
  }
}

export const sampleCoachContacts: CoachEmergencyContact[] = [
  sampleContact('sample-1', '範例學員甲', '0912-000-001', '2026Q4週三新竹早鳥班', '2026 第四季', '2026-10-02'),
  sampleContact('sample-2', '範例學員乙', '0912-000-002', '2026Q4週三新竹早鳥班', '2026 第四季', '2026-10-03'),
]

export const sampleAdminContacts: CoachEmergencyContact[] = [
  sampleContact('sample-1', '範例學員甲', '0912-000-001', '2026Q4週三新竹早鳥班', '2026 第四季', '2026-10-02'),
  sampleContact('sample-1b', '範例學員甲', '0912-000-009', '2026Q3週三新竹早鳥班', '2026 第三季', '2026-06-18'),
  sampleContact('sample-2', '範例學員乙', '', '2026Q4週一竹北夜跑班', '2026 第四季', '2026-09-21'),
  sampleContact('sample-3', '範例學員丙', '0912-000-003', '2026Q4週三台北夜跑班', '2026 第四季', '2026-11-02'),
]

export const sampleContacts = sampleCoachContacts
