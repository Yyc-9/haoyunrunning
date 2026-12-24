import type { DutyItem } from '@/components/coach/CoachDutyDetails'
import type { AttendancePayload } from '@/app/coach/attendance/CoachAttendanceClient'
import { coachDutyMakeupOpen, coachDutyWindow } from '@/lib/coach-duty-policy'

export const PREVIEW_TODAY = '2026-12-23'
export const PREVIEW_SERVER_TIME = '2026-12-23T15:10:00+08:00'
export const PREVIEW_VIEWER_ID = 'preview-coach-liu'

type PreviewCourse = {
  seasonId: string
  seasonName: string
  seasonCode: string
  seasonStatus: 'enrolling' | 'completed' | 'archived'
  isCurrentSeason: boolean
  lastClassDate: string
  courseSeasonCourseId: string
  courseSlug: string
  courseName: string
  weekday: string
  location: string
  startTime: string
  sessionDates: string[]
  coaches: Array<{ id: string; name: string }>
}

const coaches = {
  liu: { id: PREVIEW_VIEWER_ID, name: '劉丞恩' },
  zhong: { id: 'preview-coach-zhong', name: '鍾立宸' },
  wu: { id: 'preview-coach-wu', name: '吳珮慈' },
  chen: { id: 'preview-coach-chen', name: '陳盛琦' },
  zhou: { id: 'preview-coach-zhou', name: '周賢峰' },
  bien: { id: 'preview-coach-bien', name: 'BIEN CHEN' },
  luoPei: { id: 'preview-coach-luopei', name: '羅珮慈' },
  luoMin: { id: 'preview-coach-luomin', name: '羅敏耀' },
}

export const previewCourses: PreviewCourse[] = [
  {
    seasonId: 'preview-2026-q4',
    seasonName: '2026 第四季',
    seasonCode: '2026-Q4',
    seasonStatus: 'completed',
    isCurrentSeason: false,
    lastClassDate: '2027-01-05',
    courseSeasonCourseId: 'preview-q4-hsinchu-morning',
    courseSlug: 'hsinchu-morning-run-wednesday',
    courseName: '2026Q4週三新竹早鳥班',
    weekday: '週三',
    location: '新竹市',
    startTime: '05:37',
    sessionDates: ['2026-12-16', '2026-12-23', '2026-12-30'],
    coaches: [coaches.liu, coaches.zhong],
  },
  {
    seasonId: 'preview-2026-q4',
    seasonName: '2026 第四季',
    seasonCode: '2026-Q4',
    seasonStatus: 'completed',
    isCurrentSeason: false,
    lastClassDate: '2027-01-05',
    courseSeasonCourseId: 'preview-q4-taipei-night',
    courseSlug: 'taipei-night-run-wednesday',
    courseName: '2026Q4週三台北夜跑班',
    weekday: '週三',
    location: '台北市',
    startTime: '18:57',
    sessionDates: ['2026-12-16', '2026-12-23', '2026-12-30'],
    coaches: [coaches.wu],
  },
  {
    seasonId: 'preview-2026-q4',
    seasonName: '2026 第四季',
    seasonCode: '2026-Q4',
    seasonStatus: 'completed',
    isCurrentSeason: false,
    lastClassDate: '2027-01-05',
    courseSeasonCourseId: 'preview-q4-zhubei-night',
    courseSlug: 'zhubei-night-run-wednesday',
    courseName: '2026Q4週三竹北夜跑班',
    weekday: '週三',
    location: '新竹縣',
    startTime: '19:17',
    sessionDates: ['2026-12-16', '2026-12-23', '2026-12-30'],
    coaches: [coaches.chen, coaches.liu, coaches.bien, coaches.zhou, coaches.luoPei],
  },
  {
    seasonId: 'preview-2026-q4',
    seasonName: '2026 第四季',
    seasonCode: '2026-Q4',
    seasonStatus: 'completed',
    isCurrentSeason: false,
    lastClassDate: '2027-01-05',
    courseSeasonCourseId: 'preview-q4-taipei-saturday',
    courseSlug: 'taipei-morning-run-saturday',
    courseName: '2026Q4週六台北早鳥班',
    weekday: '週六',
    location: '台北市、新北市',
    startTime: '06:27',
    sessionDates: ['2026-12-12', '2026-12-19'],
    coaches: [coaches.luoMin],
  },
  {
    seasonId: 'preview-2026-q4',
    seasonName: '2026 第四季',
    seasonCode: '2026-Q4',
    seasonStatus: 'completed',
    isCurrentSeason: false,
    lastClassDate: '2027-01-05',
    courseSeasonCourseId: 'preview-q4-mixed',
    courseSlug: 'zhubei-night-run-monday-3',
    courseName: '2026好運跑班X混合訓練',
    weekday: '週二',
    location: '新竹市',
    startTime: '19:10',
    sessionDates: ['2026-12-22', '2026-12-29', '2027-01-05'],
    coaches: [coaches.liu],
  },
  {
    seasonId: 'preview-2027-q1',
    seasonName: '2027 第一季',
    seasonCode: '2027-Q1',
    seasonStatus: 'enrolling',
    isCurrentSeason: true,
    lastClassDate: '2027-03-31',
    courseSeasonCourseId: 'preview-q1-hsinchu-morning',
    courseSlug: 'hsinchu-morning-run-wednesday',
    courseName: '2027Q1週三新竹早鳥班',
    weekday: '週三',
    location: '新竹市',
    startTime: '05:00',
    sessionDates: ['2027-01-06', '2027-01-13'],
    coaches: [coaches.liu, coaches.zhong],
  },
  {
    seasonId: 'preview-2027-q1',
    seasonName: '2027 第一季',
    seasonCode: '2027-Q1',
    seasonStatus: 'enrolling',
    isCurrentSeason: true,
    lastClassDate: '2027-03-31',
    courseSeasonCourseId: 'preview-q1-zhubei-night',
    courseSlug: 'zhubei-night-run-wednesday',
    courseName: '2027Q1週三竹北夜跑班',
    weekday: '週三',
    location: '新竹縣',
    startTime: '19:00',
    sessionDates: ['2027-01-06', '2027-01-13'],
    coaches: [coaches.chen, coaches.liu, coaches.zhou, coaches.luoPei],
  },
  {
    seasonId: 'preview-2026-q3',
    seasonName: '2026 第三季',
    seasonCode: '2026-Q3',
    seasonStatus: 'archived',
    isCurrentSeason: false,
    lastClassDate: '2026-09-30',
    courseSeasonCourseId: 'preview-q3-hsinchu-morning',
    courseSlug: 'hsinchu-morning-run-wednesday',
    courseName: '2026Q3週三新竹早鳥班',
    weekday: '週三',
    location: '新竹',
    startTime: '05:37',
    sessionDates: ['2026-09-30'],
    coaches: [coaches.liu],
  },
]

function dutyState(sessionDate: string, startTime: string, now: Date) {
  const window = coachDutyWindow(sessionDate, startTime, now)
  const makeupOpen = coachDutyMakeupOpen(sessionDate, now)
  return {
    window,
    attendanceState: window.phase === 'open' ? 'check_in_open' : window.phase === 'upcoming' ? 'upcoming' : makeupOpen ? 'makeup_open' : sessionDate > PREVIEW_TODAY ? 'upcoming' : 'not_checked_in',
    canCheckIn: window.phase === 'open' || makeupOpen,
  }
}

export function previewDutyItems(now = new Date(PREVIEW_SERVER_TIME)): DutyItem[] {
  return previewCourses.flatMap((course) => course.sessionDates.flatMap((sessionDate) => course.coaches.map((coach, index) => {
    const state = dutyState(sessionDate, course.startTime, now)
    return {
      id: `${course.courseSeasonCourseId}:${sessionDate}:${coach.id}`,
      courseSeasonCourseId: course.courseSeasonCourseId,
      seasonName: course.seasonName,
      seasonCode: course.seasonCode,
      seasonStatus: course.seasonStatus,
      lastClassDate: course.lastClassDate,
      courseName: course.courseName,
      location: course.location,
      sessionDate,
      startTime: course.startTime,
      scheduledCoachId: coach.id,
      scheduledCoachName: coach.name,
      actualCoachId: coach.id,
      actualCoachName: coach.name,
      coachRole: index === 0 ? 'head_coach' : 'coach',
      leaveStatus: 'none',
      leaveReason: '',
      substituteCoachId: '',
      substituteCoachName: '',
      substituteResponse: 'none',
      adminStatus: 'not_required',
      attendanceState: state.attendanceState,
      checkedInAt: '',
      punctuality: '',
      canViewCheckIn: true,
      canCheckIn: state.canCheckIn,
      checkInOpensAt: state.window.opensAt?.toISOString() ?? '',
      canRequestLeave: sessionDate >= PREVIEW_TODAY,
      canRespondSubstitute: false,
      canViewRollCall: coach.id === PREVIEW_VIEWER_ID,
      managedByAdmin: false,
      isCancelled: false,
    } satisfies DutyItem
  })))
}

export function previewCoachOwnsCourse(courseId: string, viewerId = PREVIEW_VIEWER_ID) {
  return previewCourses.some((course) => course.courseSeasonCourseId === courseId && course.coaches.some((coach) => coach.id === viewerId))
}

export function previewAttendancePayload(courseId: string, sessionDate: string, options: { viewerId?: string; isAdmin?: boolean } = {}): AttendancePayload {
  const viewerId = options.viewerId ?? PREVIEW_VIEWER_ID
  const isAdmin = Boolean(options.isAdmin)
  const allowedCourses = previewCourses.filter((item) => item.seasonStatus !== 'archived' && (item.sessionDates.at(-1) ?? '') >= PREVIEW_TODAY && (isAdmin || item.coaches.some((coach) => coach.id === viewerId)))
  const requested = allowedCourses.find((item) => item.courseSeasonCourseId === courseId)
  const course = requested ?? allowedCourses[0] ?? previewCourses[0]
  const date = course.sessionDates.includes(sessionDate) ? sessionDate : course.sessionDates.find((item) => item >= PREVIEW_TODAY) ?? course.sessionDates[0]
  const visibleCourses = allowedCourses
  return {
    includesEveryOperatingClass: isAdmin,
    courses: visibleCourses.map((item) => ({
      seasonId: item.seasonId,
      seasonName: item.seasonName,
      seasonCode: item.seasonCode,
      seasonStatus: item.seasonStatus,
      isCurrentSeason: item.isCurrentSeason,
      lastClassDate: item.lastClassDate,
      courseSeasonCourseId: item.courseSeasonCourseId,
      courseSlug: item.courseSlug,
      courseName: item.courseName,
      weekday: item.weekday,
      location: item.location,
      meetingPoint: item.location,
      startTime: item.startTime,
      classTime: item.startTime,
      sessionDates: item.sessionDates,
    })),
    focus: { courseId: course.courseSeasonCourseId, sessionDate: date, seasonId: course.seasonId },
    enrollments: [{
      id: `preview-student-${course.courseSeasonCourseId}`,
      season_id: course.seasonId,
      course_season_course_id: course.courseSeasonCourseId,
      course_slug: course.courseSlug,
      home_course_name: course.courseName,
      name: '預覽學員',
      email: '',
      status: 'approved',
      billing_start_session_date: course.sessionDates[0],
      prior_attendance_claimed: false,
      attendance_verification_status: '',
      emergency_contact_name: '',
      emergency_contact_phone: '',
    }],
    attendance: [],
    checkins: [],
    makeups: [],
    cancellations: [],
  }
}
