/** 學員最早可看到已發布訓練計劃的時間：開課前 1 小時。 */
export const SESSION_PLAN_LEAD_MS = 60 * 60 * 1000

export const GPS_CHECKIN_FAILED_MESSAGE = '定位失敗，無法打卡。請口頭詢問其他學員今天的訓練內容。這裡不提供手動打卡。'

export type SessionPlanGps = 'idle' | 'success' | 'failed'

export type SessionPlanAccess = {
  studentVisible: boolean
  reminderDue: boolean
  /** 自打卡永遠不能改走手動，這個值固定是 false。 */
  manualCheckIn: false
  title: string
  detail: string
}

export function describeSessionPlanAccess(input: {
  publishedAt: string | null
  sessionStart: Date
  now: Date
  gps: SessionPlanGps
}): SessionPlanAccess {
  const published = Boolean(input.publishedAt)
  const hourOpen = input.now.getTime() >= input.sessionStart.getTime() - SESSION_PLAN_LEAD_MS
  const base = { manualCheckIn: false as const }

  if (!published && !hourOpen) {
    return {
      ...base,
      studentVisible: false,
      reminderDue: false,
      title: '訓練計劃尚未發布',
      detail: '教練可以提前撰寫並發布。學員要到開課前 1 小時，而且計劃已經發布，才有機會看到。',
    }
  }

  if (!published && hourOpen) {
    return {
      ...base,
      studentVisible: false,
      reminderDue: true,
      title: input.gps === 'success' ? '打卡已解鎖，但訓練計劃還沒發布' : '請發布這堂訓練計劃',
      detail: '已到開課前 1 小時，這堂訓練計劃仍未發布。請先發布。學員完成 GPS 打卡後才看得到內容，不用等教練確認打卡。',
    }
  }

  if (!hourOpen) {
    return {
      ...base,
      studentVisible: false,
      reminderDue: false,
      title: '已發布，尚未到學員可見時間',
      detail: '可以提前發布。學員端在開課前 1 小時才看得到，現在還不顯示內容。',
    }
  }

  if (input.gps === 'failed') {
    return {
      ...base,
      studentVisible: false,
      reminderDue: false,
      title: '定位失敗',
      detail: GPS_CHECKIN_FAILED_MESSAGE,
    }
  }

  if (input.gps !== 'success') {
    return {
      ...base,
      studentVisible: false,
      reminderDue: false,
      title: '請先完成 GPS 打卡',
      detail: '計劃已發布，也到了開課前 1 小時。GPS 打卡成功後立即解鎖今天的課表，不用等教練確認。',
    }
  }

  return {
    ...base,
    studentVisible: true,
    reminderDue: false,
    title: '今天的訓練計劃已解鎖',
    detail: '這筆 GPS 打卡只解鎖課表，不算官方到課。官方到課要等教練逐一點選，並標成代打。',
  }
}
