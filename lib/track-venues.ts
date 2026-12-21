export const trackVenueCountyOrder = [
  '基隆市',
  '臺北市',
  '新北市',
  '桃園市',
  '新竹市',
  '新竹縣',
  '苗栗縣',
  '臺中市',
  '彰化縣',
  '南投縣',
  '雲林縣',
  '嘉義市',
  '嘉義縣',
  '臺南市',
  '高雄市',
  '屏東縣',
  '宜蘭縣',
  '花蓮縣',
  '臺東縣',
  '澎湖縣',
  '金門縣',
  '連江縣',
] as const

export type TrackVenueCounty = (typeof trackVenueCountyOrder)[number]

export type TrackVenue = {
  name: string
  county: TrackVenueCounty
  frequent: boolean
  sourceLabel: string
  sourceUrl: string
}

/**
 * Public athletics tracks kept in code. Selecting one only fills the class
 * meeting-point draft. Existing saved meeting-point text is not rewritten.
 */
export const trackVenues: readonly TrackVenue[] = [
  { name: '板橋第一運動場', county: '新北市', frequent: true, sourceLabel: '新北市政府體育局', sourceUrl: 'https://www.t-sports.ntpc.gov.tw/home.jsp?id=ca807903881df82f' },
  { name: '三重區綜合運動場', county: '新北市', frequent: true, sourceLabel: '新北市三重區公所', sourceUrl: 'https://www.sanchong.ntpc.gov.tw/home.jsp?act=be4f48068b2b0031&dataserno=682f2fe2ab86c8869cf0ce516d282f45&id=03871f85bbdc10c9' },
  { name: '臺北田徑場', county: '臺北市', frequent: true, sourceLabel: '臺北市政府體育局場館設施管理系統', sourceUrl: 'https://vbs.sports.taipei/venues/?K=126' },
  { name: '板橋第二運動場', county: '新北市', frequent: true, sourceLabel: '新北市政府體育局', sourceUrl: 'https://www.t-sports.ntpc.gov.tw/home.jsp?id=3dd334a77c88bfd6' },

  { name: '基隆市立田徑場', county: '基隆市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/7525' },

  { name: '新莊田徑場', county: '新北市', frequent: false, sourceLabel: '新北市政府體育局', sourceUrl: 'https://www.t-sports.ntpc.gov.tw/home.jsp?id=cde22cf69925c531' },
  { name: '新北市土城區綜合體育場', county: '新北市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6348' },
  { name: '中和區錦和運動公園', county: '新北市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay（場內設施為 PU 跑道）', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6494' },
  { name: '泰山體育園區', county: '新北市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6128' },
  { name: '新北市新店區陽光運動園區', county: '新北市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/17877' },
  { name: '烏來田徑場', county: '新北市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/15363' },

  { name: '桃園市立田徑場', county: '桃園市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/11450' },
  { name: '龍潭運動公園', county: '桃園市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/7507' },

  { name: '新竹市立田徑場', county: '新竹市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/5269' },
  { name: '新竹市立香山綜合運動場', county: '新竹市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/11541' },

  { name: '新竹縣體育場', county: '新竹縣', frequent: false, sourceLabel: '新竹縣體育場', sourceUrl: 'https://stadium.hcc.edu.tw/' },
  { name: '新竹縣第二運動場', county: '新竹縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/16757' },
  { name: '尖石鄉綜合運動場', county: '新竹縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/23265' },

  { name: '苗栗縣立體育場-田徑場', county: '苗栗縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/7305' },
  { name: '竹南運動公園', county: '苗栗縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/16790' },
  { name: '苑裡鎮運動公園', county: '苗栗縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/20297' },

  { name: '臺中市立豐原體育場', county: '臺中市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/13908' },
  { name: '臺灣體育運動大學田徑場', county: '臺中市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/9411' },
  { name: '大甲體育場', county: '臺中市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/14626' },
  { name: '大里運動公園', county: '臺中市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/13940' },
  { name: '霧峰區綜合運動場', county: '臺中市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/15594' },
  { name: '臺中市太平區運動場', county: '臺中市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/15440' },
  { name: '臺中港區第六運動場', county: '臺中市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/14876' },
  { name: '中正田徑場', county: '臺中市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/25306' },

  { name: '彰化縣立體育場田徑場', county: '彰化縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/7867' },
  { name: '鹿港鎮立體育場田徑場', county: '彰化縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/13473' },
  { name: '社頭鄉運動公園', county: '彰化縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/13745' },
  { name: '陽明運動公園', county: '彰化縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/12810' },

  { name: '南投縣立體育場', county: '南投縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/9797' },
  { name: '草屯鎮中山運動公園', county: '南投縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/12697' },

  { name: '雲林縣立田徑場', county: '雲林縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/33405' },
  { name: '雲林縣立斗南田徑場', county: '雲林縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6092' },
  { name: '斗六市立運動場(田徑場)', county: '雲林縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/7030' },
  { name: '虎尾鎮立體育場', county: '雲林縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/5082' },

  { name: '嘉義市立田徑場', county: '嘉義市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/10443' },

  { name: '嘉義縣立田徑場', county: '嘉義縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/9451' },
  { name: '大林鎮運動公園', county: '嘉義縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/16718' },
  { name: '阿里山鄉鄉立體育場', county: '嘉義縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/7500' },

  { name: '永華體育園區-臺南市立體育場', county: '臺南市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/2511' },
  { name: '臺南市立新營體育場-新營田徑場', county: '臺南市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/5367' },
  { name: '新化體育公園', county: '臺南市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/22005' },
  { name: '善化大同運動場', county: '臺南市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/15409' },

  { name: '中正運動場', county: '高雄市', frequent: false, sourceLabel: '高雄市政府運動發展局（iPlay 登錄為苓雅運動園區）', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6598' },
  { name: '高雄國家體育場', county: '高雄市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/11825' },
  { name: '鳳山田徑場', county: '高雄市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/10457' },
  { name: '旗山體育場', county: '高雄市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6599' },
  { name: '小港運動場', county: '高雄市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6640' },
  { name: '高雄市桃源區雅你綜合運動場', county: '高雄市', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/14511' },

  { name: '屏東縣立田徑場', county: '屏東縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6083' },

  { name: '宜蘭運動公園', county: '宜蘭縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/2489' },
  { name: '羅東運動公園', county: '宜蘭縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/30367' },
  { name: '頭城鎮立田徑場', county: '宜蘭縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/9492' },
  { name: '三星鄉綜合運動場', county: '宜蘭縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6369' },
  { name: '宜蘭縣南澳鄉綜合田徑場', county: '宜蘭縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/23846' },

  { name: '花蓮縣立田徑場', county: '花蓮縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/5872' },
  { name: '花蓮縣立美崙田徑場', county: '花蓮縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6954' },
  { name: '花崗山田徑場', county: '花蓮縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6966' },

  { name: '臺東縣立體育場', county: '臺東縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/6144' },
  { name: '池上鄉綜合運動場', county: '臺東縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/24089' },
  { name: '延平鄉綜合體育場', county: '臺東縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/14434' },

  { name: '澎湖縣立田徑場', county: '澎湖縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/23759' },

  { name: '金門縣立體育場田徑場', county: '金門縣', frequent: false, sourceLabel: '金門縣運動發展中心金城館；iPlay 登錄於金城綜合體育館', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/7396' },

  { name: '福澳運動場(連江縣立南竿田徑場)', county: '連江縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/14623' },
  { name: '北竿綜合運動場', county: '連江縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/15060' },
  { name: '東引鄉立田徑場', county: '連江縣', frequent: false, sourceLabel: '全國運動場館資訊網 iPlay', sourceUrl: 'https://iplay.sports.gov.tw/gyminfo/index/14827' },
]

export const frequentTrackVenueNames = trackVenues.filter((venue) => venue.frequent).map((venue) => venue.name)

export type MeetingPointGroup = {
  title: string
  options: string[]
}

function foldVenueText(value: string) {
  return value.trim().replaceAll('台', '臺').toLowerCase()
}

function matchesQuery(name: string, county: string, query: string) {
  if (!query) return true
  const folded = foldVenueText(query)
  return foldVenueText(name).includes(folded) || foldVenueText(county).includes(folded)
}

export function catalogVenueNames() {
  return new Set(trackVenues.map((venue) => venue.name))
}

export function storedMeetingPointsOutsideCatalog(stored: readonly string[], current = '') {
  const catalog = catalogVenueNames()
  const extras: string[] = []
  for (const value of [...stored, current]) {
    const name = value.trim()
    if (!name || catalog.has(name) || extras.includes(name)) continue
    extras.push(name)
  }
  return extras.sort((left, right) => left.localeCompare(right, 'zh-Hant'))
}

export function meetingPointGroups(input: {
  query: string
  county: string
  stored: readonly string[]
  current?: string
}): MeetingPointGroup[] {
  const query = input.query.trim()
  const county = input.county.trim() || 'all'
  const groups: MeetingPointGroup[] = []

  const frequent = trackVenues
    .filter((venue) => venue.frequent)
    .filter((venue) => county === 'all' || county === '常用' || county === venue.county)
    .filter((venue) => matchesQuery(venue.name, venue.county, query))
    .map((venue) => venue.name)
  if (frequent.length && county !== '已用過') groups.push({ title: '常用', options: frequent })

  if (county !== '常用' && county !== '已用過') {
    for (const item of trackVenueCountyOrder) {
      if (county !== 'all' && county !== item) continue
      const options = trackVenues
        .filter((venue) => venue.county === item && !venue.frequent)
        .filter((venue) => matchesQuery(venue.name, venue.county, query))
        .map((venue) => venue.name)
        .sort((left, right) => left.localeCompare(right, 'zh-Hant'))
      if (options.length) groups.push({ title: item, options })
    }
  }

  if (county === 'all' || county === '已用過') {
    const extras = storedMeetingPointsOutsideCatalog(input.stored, input.current ?? '')
      .filter((name) => matchesQuery(name, '', query))
    if (extras.length) groups.push({ title: '已用過的其他地點', options: extras })
  }

  return groups
}
