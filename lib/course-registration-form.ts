export const coursePolicyRules = [
  '若遇豪大雨、打雷等足以影響教課安全之氣候狀況，教練團隊將於當日課程前一小時於 LINE 群組決定是否暫停課程乙次，補課訊息另於群組通知。',
  '若遇到一般雨勢、或場地因素導致不適合當次訓練，則依教練當日公布更改地點或暫停課程，並於當日課程前於 LINE 群組公告，若暫停需補課，則訊息另於群組通知。',
  '若遇到颱風、地震等不可抗拒因素，課程將以當日政府宣布停班停課之公告，若暫停乙次之補課訊息另於群組通知。',
  '因運動安全考量，請學員務必穿著適合運動之裝備、建議善用 GPS 手錶，並於課程中遵守教練、助教指導。',
  '取消與退費政策：報名成功後，第二堂課前若決定取消報名，則退剩餘堂數費用，第三堂課後恕不退費；申請退費者請提供銀行帳戶，退回金額將扣除行政手續費。',
  '學員若因故無法參與當週課程，可至其他班級進行補課，時效為本期課程期間內，且無法延至下一期課程，或是教練提供該週課表，學員自主完成訓練。',
  '本課程非大型活動，不具比賽性質，故無保險服務，本人知悉本課程不包含保險，請學員自行斟酌是否另行加保。',
  '如您曾發生下列症狀及狀況，屬猝死高危險群，請諮詢醫生專業判斷，慎重考慮自身安全，切勿勉強參加。\nA. 不明原因的頭暈、胸部不適（胸悶、胸痛）、呼吸困難\nB. 突然失去知覺\nC. 高血壓（>140/90mmHg）\nD. 心臟病\nE. 腎功能異常\nF. 糖尿病\nG. 高血脂（總膽固醇 >240mg/DI）\nH. 家族心臟病史（一等親在 60 歲前發生心臟病或猝死）\nI. 癲癇',
  '本人是自願參加本活動，並願意承擔自身的意外風險及責任，並無權向主辦單位（包括教練、職員、直接或間接與活動有關人士、工作人員或組織等）、及其它相關機構等，對本人在訓練中、往返活動場地途中、活動中發生或其引致之自身意外、死亡或任何形式的損失索償或追討責任。',
  '本人聲明：本人身體健康及有能力參加本活動，並經由執業醫生確認本人之體適能合乎參加該活動。',
  '本課程無傷停機制，運動具有潛在運動傷害之風險，在課程中，如遇運動傷害之學員，需主動通報教練團，教練團將給予專業醫生及治療師之建議，並於受傷期間的課程中，給予個別化恢復運動能力之訓練及建議。',
  '本人接受並遵守教練團隊為目標賽事或活動訂立的所有訓練規則；如未能遵守規則，則主辦者有取消本人訓練營資格的權利。若多次未與教練討論並私下參加非目標賽事；未配合訓練營訓練課表，導致影響訓練成效或受傷，主辦者概不負責。',
  '本人同意並授權團隊於本跑班中進行拍攝、肖像使用、及公開展示本人之肖像（包含照片及視訊影像）、名字、聲音於本活動作品上。除主辦單位與本課程相關贊助單位，基於宣傳用途之播放、展出或登載行為外，不得另做其他用途。',
  '本人同意授權主辦單位得將前述著作，以各種管道或印刷方式呈現授權內容之全部或部分、並可公開發表，無須再通知或經由本人同意，唯公開發表時必須尊重本人之形象。',
  '本課程以喜愛跑步運動民眾為招募對象，非跑步教練（師資）培訓班，若發現有學員以電子器材方式或任何形式刻意全程記錄課程內容，經屢勸不聽或不願配合，主辦單位有權謝絕繼續參與課程，剩餘課程退費金額比照一般退費規範。',
  '本課程家人、朋友謝絕旁聽，除教練團與主辦單位相關人員外，如有特殊需求，請洽隨班教練，若因故需暫時離開群體時，務必告知教練，以策安全。',
  '本課程教練配置基本為：一位教練，如總教練為培育其他助教，則將安排一位（或以上）助教協助課程。',
  '以上事項如有未盡事宜，得隨時修訂之，本活動單位保有更動修改之權利。',
  '完成報名繳費之參加者，視為同意以上聲明。',
] as const

export const invoiceDeliveryOptions = [
  '手機條碼載具（請於下方欄位填寫）',
  '寄至其他電子信箱（請於下方欄位填寫）',
  '寄至本次的電子信箱或 Gmail 信箱',
] as const

/** Correct the two known imported name variants without converting other name characters. */
export function normalizeRegistrationStudentName(name: string) {
  return name.replace(/谢/g, '謝').replace(/週/g, '周')
}

export type DirectCourseRegistration = {
  studentType: 'returning' | 'new'
  studentName: string
  phone: string
  lineId: string
  emergencyContactName: string
  emergencyContactPhone: string
  referrer: string
  registrationChannel?: string
  registrationChannelCoachKey?: string
  registrationChannelCoachName?: string
  recentChallenge: string
  recentGoal: string
  injuryHistory: string
  runningStatus: string
  billingStartSessionDate: string
  priorAttendanceClaimed: boolean
  quoteToken: string
  transferLastFive: string
  invoiceDelivery: string
  invoiceDetail: string
  notes: string
  registrationAnswer?: string
  registrationQuestionVersion?: string
  taxInvoiceInfo: string
  coachSubstituteConsent: boolean
  rulesConsent: boolean
  finalConsent: boolean
}
