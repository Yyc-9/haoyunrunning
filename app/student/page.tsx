'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  CalendarCheck2,
  ChevronRight,
  Gauge,
  Settings,
  Trophy,
} from 'lucide-react'
import Link from 'next/link'
import { useAuth } from '@/app/providers'
import { useLanguage } from '@/app/language-context'
import StudentClassHome from '@/components/StudentClassHome'
import StudentCoachBindingPanel from '@/components/StudentCoachBindingPanel'
import { StudentAccessLoading, StudentCoachHandoffScreen, StudentEnrollmentWaitScreen, StudentLoginScreen } from '@/components/student/StudentAccessScreens'
import { StudentFeedbackForm } from '@/components/student/StudentFeedbackForm'
import { StudentRaceGoalsPanel } from '@/components/student/StudentRaceGoalsPanel'
import { StudentSettingsDialog } from '@/components/student/StudentSettingsDialog'
import { StudentTrainingDataPanel } from '@/components/student/StudentTrainingDataPanel'
import { StudentTrainingPlanPanel } from '@/components/student/StudentTrainingPlanPanel'
import { StudentWeekPlanPanel } from '@/components/student/StudentWeekPlanPanel'
import { worldRaceCatalog } from '@/components/student/student-race-catalog'
import {
  addMyStudentRace,
  getMyStudentRaces,
  getMyStudentAccess,
  getMyTrainingFeedback,
  getMyTrainingPlans,
  removeMyStudentRace,
  supabase,
  submitTrainingFeedback,
  type StudentRace,
  type StudentAccessState,
  type TrainingFeedback,
  type TrainingPlan,
} from '@/lib/supabase'
import {
  formatTodayLabel,
  formatWeekRange,
  getTodayInfo,
  isToday,
} from '@/lib/week-dates'

export default function StudentPage() {
  const { user, isLoggedIn, isLoading, updateUser } = useAuth()
  const { language, t } = useLanguage()
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [plans, setPlans] = useState<TrainingPlan[]>([])
  const [recentFeedback, setRecentFeedback] = useState<TrainingFeedback[]>([])
  const [studentRaces, setStudentRaces] = useState<StudentRace[]>([])
  const [studentAccessState, setStudentAccessState] = useState<StudentAccessState>('not_enrolled')
  const [canAccessTraining, setCanAccessTraining] = useState(false)
  const [accessChecked, setAccessChecked] = useState(false)
  const [coachBound, setCoachBound] = useState(false)
  const [boundCoachName, setBoundCoachName] = useState('')
  const [dataError, setDataError] = useState('')
  const [isLoadingData, setIsLoadingData] = useState(false)
  const [selectedRaceId, setSelectedRaceId] = useState(worldRaceCatalog[0].id)
  const [raceError, setRaceError] = useState('')
  const [raceMessage, setRaceMessage] = useState('')
  const [isAddingRace, setIsAddingRace] = useState(false)
  const [settingsMessage, setSettingsMessage] = useState('')
  const [settingsError, setSettingsError] = useState('')
  const [isSavingSettings, setIsSavingSettings] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [customRace, setCustomRace] = useState({
    raceName: '',
    location: '',
    country: '',
    raceDate: '',
    distance: '',
  })
  const [feedback, setFeedback] = useState({
    distance: '',
    duration: '',
    pace: '',
    heartRate: '',
    rpe: 6,
    sleepQuality: '普通',
    fatigueLevel: '普通',
    painLocation: '',
    completedOriginalPlan: '完成原計畫',
    note: '',
    screenshotName: '',
    feeling: '',
  })
  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    pb: '',
  })
  const [now, setNow] = useState(() => new Date())

  const todayInfo = useMemo(() => getTodayInfo(now, language), [language, now])
  const currentWeekPlans = useMemo(
    () => plans.filter((plan) => plan.week_start === todayInfo.weekStart || (plan.workout_date >= todayInfo.weekStart && plan.workout_date <= todayInfo.weekEnd)),
    [plans, todayInfo.weekEnd, todayInfo.weekStart]
  )
  const todayPlan = useMemo(
    () => currentWeekPlans.find((plan) => isToday(plan.workout_date, todayInfo.todayIso)) ?? null,
    [currentWeekPlans, todayInfo.todayIso]
  )
  const latestPlan = todayPlan ?? currentWeekPlans[0]
  const displayName = user?.name || '好運跑者'
  const currentWeek = latestPlan?.week_number
  const currentProgram = user?.role === 'coach' ? '教練帳號' : '好運跑班學員'
  const currentGoal = user?.pb ? `${language === 'en' ? 'Current PB: ' : '目前 PB：'}${user.pb}` : '等待教練同步目標'
  const isCoach = user?.role === 'coach' || user?.role === 'admin'
  const coachStatusText = boundCoachName || (coachBound || latestPlan ? '已綁定' : '待綁定')
  const selectedCatalogRace = worldRaceCatalog.find((race) => race.id === selectedRaceId) ?? worldRaceCatalog[0]
  const isCustomRace = selectedRaceId === 'custom'
  const submittedPlanIds = new Set(
    recentFeedback
      .map((item) => item.training_plan_id)
      .filter((id): id is string => Boolean(id))
  )
  const currentWeekPlanIds = new Set(currentWeekPlans.map((plan) => plan.id))
  const completedPlanCount = Array.from(submittedPlanIds).filter((id) => currentWeekPlanIds.has(id)).length
  const completionRate = currentWeekPlans.length > 0 ? Math.min(100, Math.round((completedPlanCount / currentWeekPlans.length) * 100)) : 0
  const totalDistance = recentFeedback.reduce((sum, item) => sum + (item.distance_km ?? 0), 0)
  const feedbackWithRpe = recentFeedback.filter((item) => typeof item.rpe === 'number')
  const averageRpe =
    feedbackWithRpe.length > 0
      ? feedbackWithRpe.reduce((sum, item) => sum + (item.rpe ?? 0), 0) / feedbackWithRpe.length
      : null
  const feedbackWithHeartRate = recentFeedback.filter((item) => typeof item.average_heart_rate === 'number')
  const averageHeartRate =
    feedbackWithHeartRate.length > 0
      ? Math.round(
          feedbackWithHeartRate.reduce((sum, item) => sum + (item.average_heart_rate ?? 0), 0) /
            feedbackWithHeartRate.length
        )
      : null
  const latestFeedback = recentFeedback[0]
  const recentLoadItems = recentFeedback
    .slice(0, 7)
    .reverse()
    .map((item) => ({
      id: item.id,
      label: new Date(item.created_at).toLocaleDateString(language, { month: 'numeric', day: 'numeric' }),
      load: Math.round((item.distance_km ?? 0) * (item.rpe ?? 0)),
      distance: item.distance_km ?? 0,
      rpe: item.rpe,
    }))
  const maxRecentLoad = Math.max(...recentLoadItems.map((item) => item.load), 1)
  const trainingLoad = recentLoadItems.reduce((sum, item) => sum + item.load, 0)
  const intensityScore = averageRpe ? Math.min(100, Math.round((averageRpe / 10) * 100)) : 0
  const aerobicShare =
    recentFeedback.length > 0
      ? Math.round((recentFeedback.filter((item) => (item.rpe ?? 0) <= 5).length / recentFeedback.length) * 100)
      : 0
  const tempoShare =
    recentFeedback.length > 0
      ? Math.round((recentFeedback.filter((item) => (item.rpe ?? 0) > 5 && (item.rpe ?? 0) <= 7).length / recentFeedback.length) * 100)
      : 0
  const hardShare = recentFeedback.length > 0 ? Math.max(0, 100 - aerobicShare - tempoShare) : 0
  const trainingStatus =
    recentFeedback.length === 0
      ? '等待首次回饋'
      : averageRpe && averageRpe >= 8
        ? '強度偏高'
        : completionRate >= 75
          ? '穩定推進'
          : '建立節奏'
  const recoveryHint =
    recentFeedback.length === 0
      ? '先提交一次訓練回饋'
      : averageRpe && averageRpe >= 8
        ? '請和教練確認恢復'
        : averageHeartRate && averageHeartRate >= 170
          ? '關注心率與睡眠'
          : '可以按計畫推進'
  const loadZone =
    trainingLoad === 0 ? '完成訓練後提交回饋' : trainingLoad < 180 ? '輕負荷' : trainingLoad < 420 ? '適中負荷' : '高負荷'
  const dashboardNav: Array<
    | { type: 'link'; href: string; icon: React.ElementType; label: string }
    | { type: 'button'; icon: React.ElementType; label: string }
  > = [
    { type: 'link', href: '/profile#attendance-overview', icon: CalendarCheck2, label: '我的點名' },
    { type: 'link', href: '#training-data', icon: Gauge, label: '訓練資料' },
    { type: 'link', href: '#training-plan', icon: CalendarDays, label: '訓練計畫' },
    { type: 'link', href: '#goals', icon: Trophy, label: '我的目標' },
    { type: 'button', icon: Settings, label: '設定' },
  ]

  const groupedPlans = useMemo(() => {
    if (currentWeekPlans.length === 0) return []

    return [{
      week: currentWeek ?? 0,
      plans: currentWeekPlans,
    }]
  }, [currentWeek, currentWeekPlans])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let isActive = true

    const loadStudentData = async () => {
      if (!user) {
        setPlans([])
        setRecentFeedback([])
        setStudentRaces([])
        setAccessChecked(true)
        return
      }

      setAccessChecked(false)
      setIsLoadingData(true)
      setDataError('')

      try {
        const access = await getMyStudentAccess()
        if (!isActive) return

        setStudentAccessState(access.state)
        setCanAccessTraining(access.canAccessTraining)
        setCoachBound(access.coachBound ?? false)
        setBoundCoachName(access.coachName ?? '')

        if (!access.canAccessTraining) {
          setPlans([])
          setRecentFeedback([])
          setStudentRaces([])
          return
        }

        const [planData, feedbackData, raceData] = await Promise.all([
          getMyTrainingPlans(user.id),
          getMyTrainingFeedback(user.id),
          getMyStudentRaces(user.id),
        ])

        if (!isActive) return
        setPlans(planData)
        setRecentFeedback(feedbackData)
        setStudentRaces(raceData)
      } catch (error) {
        console.error('Load student dashboard data error:', error)
        if (isActive) {
          setDataError(error instanceof Error ? error.message : '讀取學員資料失敗。')
        }
      } finally {
        if (isActive) {
          setAccessChecked(true)
          setIsLoadingData(false)
        }
      }
    }

    loadStudentData()

    const realtimeClient = supabase

    if (!user || !realtimeClient) {
      return () => {
        isActive = false
      }
    }

    const channel = realtimeClient
      .channel(`student-training-plans-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'training_plans',
          filter: `student_id=eq.${user.id}`,
        },
        () => {
          loadStudentData()
        }
      )
      .subscribe()

    return () => {
      isActive = false
      realtimeClient.removeChannel(channel)
    }
  }, [todayInfo.weekStart, user])

  useEffect(() => {
    if (!user) return

    setProfileForm({
      name: user.name || '',
      phone: user.phone || '',
      pb: user.pb || '',
    })
  }, [user])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const params = new URLSearchParams(window.location.search)
    if (params.get('settings') === '1') {
      setIsSettingsOpen(true)
    }
  }, [])

  useEffect(() => {
    if (!isSettingsOpen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSettingsOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isSettingsOpen])

  const updateField = (field: keyof typeof feedback, value: string | number) => {
    setFeedback((current) => ({ ...current, [field]: value }))
  }

  const scrollPlanTrack = (week: number, direction: 'left' | 'right') => {
    const track = document.getElementById(`week-plan-track-${week}`)
    track?.scrollBy({
      left: direction === 'left' ? -280 : 280,
      behavior: 'smooth',
    })
  }

  const updateProfileField = (field: keyof typeof profileForm, value: string) => {
    setProfileForm((current) => ({ ...current, [field]: value }))
    setSettingsMessage('')
    setSettingsError('')
  }

  const parseDistance = (value: string) => {
    const match = value.replace(',', '.').match(/\d+(\.\d+)?/)
    return match ? Number(match[0]) : null
  }

  const parseHeartRate = (value: string) => {
    const match = value.match(/\d+/)
    return match ? Number(match[0]) : null
  }


  const updateCustomRace = (field: keyof typeof customRace, value: string) => {
    setCustomRace((current) => ({ ...current, [field]: value }))
    setRaceMessage('')
    setRaceError('')
  }

  const handleAddRace = async () => {
    setRaceError('')
    setRaceMessage('')

    if (!isLoggedIn || !user) {
      setRaceError('請先登入，登入後才能儲存賽事目標。')
      return
    }

    const raceInput = isCustomRace
      ? {
          race_name: customRace.raceName.trim(),
          location: customRace.location.trim(),
          country: customRace.country.trim(),
          race_date: customRace.raceDate || null,
          distance: customRace.distance.trim(),
          source: 'custom' as const,
        }
      : {
          race_name: selectedCatalogRace.raceName,
          location: selectedCatalogRace.location,
          country: selectedCatalogRace.country,
          race_date: selectedCatalogRace.raceDate,
          distance: selectedCatalogRace.distance,
          source: 'catalog' as const,
        }

    if (!raceInput.race_name) {
      setRaceError('請填寫賽事名稱。')
      return
    }

    setIsAddingRace(true)

    try {
      const savedRace = await addMyStudentRace({
        student_id: user.id,
        ...raceInput,
        status: 'accepted',
        notes: '學員已中籤，加入目標賽事面板。',
      })
      setStudentRaces((current) =>
        [...current, savedRace].sort((a, b) =>
          (a.race_date || '9999-12-31').localeCompare(b.race_date || '9999-12-31')
        )
      )
      setRaceMessage('已加入你的目標賽事面板。')
      if (isCustomRace) {
        setCustomRace({ raceName: '', location: '', country: '', raceDate: '', distance: '' })
      }
    } catch (error) {
      setRaceError(error instanceof Error ? error.message : '儲存賽事失敗，請稍後再試。')
    } finally {
      setIsAddingRace(false)
    }
  }

  const handleRemoveRace = async (raceId: string) => {
    if (!user) return

    setRaceError('')
    setRaceMessage('')

    try {
      await removeMyStudentRace(raceId, user.id)
      setStudentRaces((current) => current.filter((race) => race.id !== raceId))
      setRaceMessage('已從面板移除該賽事。')
    } catch (error) {
      setRaceError(error instanceof Error ? error.message : '移除賽事失敗，請稍後再試。')
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSubmitError('')
    setSubmitted(false)

    if (!isLoggedIn || !user) {
      setSubmitError('請先登入，登入後回饋才會同步到教練端。')
      return
    }

    setIsSubmitting(true)

    try {
      const structuredFeeling = [
        feedback.feeling.trim() ? `訓練感受：${feedback.feeling.trim()}` : '',
        `睡眠質量：${feedback.sleepQuality}`,
        `疲勞程度：${feedback.fatigueLevel}`,
        `是否完成原計畫：${feedback.completedOriginalPlan}`,
        feedback.painLocation.trim() ? `疼痛 / 不適位置：${feedback.painLocation.trim()}` : '疼痛 / 不適位置：無明顯不適',
        feedback.note.trim() ? `備註：${feedback.note.trim()}` : '',
        feedback.screenshotName ? `跑步截圖：${feedback.screenshotName}` : '',
      ]
        .filter(Boolean)
        .join('\n')

      await submitTrainingFeedback({
        training_plan_id: latestPlan?.id ?? null,
        student_id: user.id,
        coach_id: latestPlan?.coach_id ?? null,
        distance_km: parseDistance(feedback.distance),
        duration_text: feedback.duration,
        pace_text: feedback.pace,
        average_heart_rate: parseHeartRate(feedback.heartRate),
        rpe: feedback.rpe,
        feeling: structuredFeeling,
      })

      setSubmitted(true)
      const feedbackData = await getMyTrainingFeedback(user.id)
      setRecentFeedback(feedbackData)
    } catch (error) {
      console.error('Submit training feedback error:', error)
      setSubmitError(error instanceof Error ? error.message : '提交失敗，請稍後再試。')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSaveSettings = async (event: React.FormEvent) => {
    event.preventDefault()
    setSettingsMessage('')
    setSettingsError('')

    if (!isLoggedIn || !user) {
      setSettingsError('請先登入，登入後才能儲存資料。')
      return
    }

    if (!supabase) {
      setSettingsError('Supabase 尚未設定，暫時無法儲存資料。')
      return
    }

    setIsSavingSettings(true)

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error('請先重新登入後再儲存資料。')
      }

      const response = await fetch('/api/account/me', {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          name: profileForm.name.trim() || user.name,
          phone: profileForm.phone.trim(),
          pb: profileForm.pb.trim(),
        }),
      })

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string
        profile?: {
          name?: string | null
          phone?: string | null
          pb?: string | null
        }
      }

      if (!response.ok || !payload.profile) {
        throw new Error(payload.error || '儲存失敗，請稍後再試。')
      }

      updateUser({
        name: payload.profile.name || profileForm.name.trim() || user.name,
        phone: payload.profile.phone || '',
        pb: payload.profile.pb || '',
      })
      setSettingsMessage('資料已更新。')
      window.setTimeout(() => setIsSettingsOpen(false), 500)
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : '儲存失敗，請稍後再試。')
    } finally {
      setIsSavingSettings(false)
    }
  }

  if (isLoading || (isCoach && !accessChecked)) {
    return <StudentAccessLoading />
  }

  if (isCoach && !canAccessTraining) {
    return <StudentCoachHandoffScreen name={displayName} />
  }

  if (!isLoggedIn || !user) {
    return <StudentLoginScreen />
  }

  if (!canAccessTraining) {
    return <StudentEnrollmentWaitScreen studentAccessState={studentAccessState} />
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-apple-gray-50 to-white pt-24">
      <section className="px-4 py-10 sm:px-6 lg:px-8">
        <div className="container mx-auto max-w-7xl">
          <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-apple-blue">
                學員看板
              </p>
              <h1 className="text-4xl font-black text-apple-gray-900 md:text-5xl">
                {displayName}，今天照顧好這一課。
              </h1>
              {isCoach ? <Link href="/coach" className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-black px-5 text-sm font-black text-white">你也有教練身分，前往今日工作台<ArrowRight className="h-4 w-4" /></Link> : null}
              <p className="mt-4 max-w-3xl text-lg leading-8 text-apple-gray-600">
                課表、完成狀態與訓練感受都集中在這裡。回報越清楚，教練越能幫你把下一週調得剛剛好。
              </p>
            </div>
            <div className="apple-card p-5">
              <p className="text-sm text-apple-gray-500">{t.schedule.thisWeeksPlan}</p>
              <p className="mt-1 text-xl font-bold text-apple-gray-900">{currentProgram}</p>
              <p className="mt-1 text-sm text-apple-gray-600">
                {formatWeekRange(todayInfo.weekStart, language)}
              </p>
              <p className="mt-2 text-sm text-apple-gray-600">
                {formatTodayLabel(todayInfo.todayIso, language)}
              </p>
              <p className="mt-2 text-xs font-semibold text-apple-gray-500">
                {currentWeek ? (language === 'en' ? `Week ${currentWeek} · ` : `第 ${currentWeek} 周 · `) : ''}
                {currentGoal}
              </p>
            </div>
          </div>

          <StudentClassHome />

          {dataError && (
            <div className="mb-6 rounded-3xl bg-amber-50 p-4 text-sm leading-6 text-amber-800">
              目前真實資料讀取失敗，請稍後再試。資訊：{dataError}
            </div>
          )}

          <nav className="mb-6 grid gap-3 sm:grid-cols-5" aria-label="學員看板功能">
            {dashboardNav.map((item) => (
              item.type === 'link' ? (
                <a
                  key={item.label}
                  href={item.href}
                  className="group flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3 text-left shadow-sm transition hover:border-black/20 hover:bg-apple-gray-100"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black text-white">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <span className="font-bold text-apple-gray-900">{item.label}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-apple-gray-400 transition group-hover:translate-x-0.5 group-hover:text-apple-gray-800" />
                </a>
              ) : (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="group flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3 text-left shadow-sm transition hover:border-black/20 hover:bg-apple-gray-100"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black text-white">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <span className="font-bold text-apple-gray-900">{item.label}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-apple-gray-400 transition group-hover:translate-x-0.5 group-hover:text-apple-gray-800" />
                </button>
              )
            ))}
          </nav>

          {!isCoach ? (
            <div className="mb-6">
              <StudentCoachBindingPanel
                currentCoachName={boundCoachName}
                onBound={(coachName) => {
                  setCoachBound(true)
                  setBoundCoachName(coachName)
                }}
              />
            </div>
          ) : null}

          <StudentTrainingDataPanel
            language={language}
            trainingStatus={trainingStatus}
            loadZone={loadZone}
            trainingLoad={trainingLoad}
            planCount={plans.length}
            completionRate={completionRate}
            averageRpe={averageRpe}
            recoveryHint={recoveryHint}
            totalDistance={totalDistance}
            recentFeedbackCount={recentFeedback.length}
            averageHeartRate={averageHeartRate}
            completedPlanCount={completedPlanCount}
            intensityScore={intensityScore}
            recentLoadItems={recentLoadItems}
            maxRecentLoad={maxRecentLoad}
            aerobicShare={aerobicShare}
            tempoShare={tempoShare}
            hardShare={hardShare}
            latestFeedback={latestFeedback}
          />

          <div className="grid min-w-0 gap-6 lg:grid-cols-[0.95fr_1.05fr]">
            <section className="min-w-0 space-y-6">
              <StudentTrainingPlanPanel
                t={t}
                todayInfo={todayInfo}
                language={language}
                latestPlan={latestPlan}
                todayPlan={todayPlan}
                isLoadingData={isLoadingData}
                coachBound={coachBound}
                coachStatusText={coachStatusText}
              />


              <StudentRaceGoalsPanel
                language={language}
                studentRaces={studentRaces}
                selectedRaceId={selectedRaceId}
                setSelectedRaceId={setSelectedRaceId}
                setRaceError={setRaceError}
                setRaceMessage={setRaceMessage}
                handleAddRace={handleAddRace}
                isAddingRace={isAddingRace}
                isCustomRace={isCustomRace}
                customRace={customRace}
                updateCustomRace={updateCustomRace}
                selectedCatalogRace={selectedCatalogRace}
                raceMessage={raceMessage}
                raceError={raceError}
                handleRemoveRace={handleRemoveRace}
              />

              <StudentWeekPlanPanel
                t={t}
                todayInfo={todayInfo}
                language={language}
                groupedPlans={groupedPlans}
                scrollPlanTrack={scrollPlanTrack}
              />
            </section>

            <StudentFeedbackForm
              isLoggedIn={isLoggedIn}
              feedback={feedback}
              language={language}
              submitted={submitted}
              submitError={submitError}
              isSubmitting={isSubmitting}
              isLoading={isLoading}
              updateField={updateField}
              handleSubmit={handleSubmit}
            />
          </div>

        </div>
      </section>

      <StudentSettingsDialog
        open={isSettingsOpen}
        email={user?.email}
        profileForm={profileForm}
        settingsMessage={settingsMessage}
        settingsError={settingsError}
        isSavingSettings={isSavingSettings}
        onClose={() => setIsSettingsOpen(false)}
        onChange={updateProfileField}
        onSubmit={handleSaveSettings}
      />
    </div>
  )
}
