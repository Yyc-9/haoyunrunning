/** Use the offering quarter, including when a course is copied to another season. */
export function seasonCourseName(name: string, code: string, includeSeason = true) {
  if (!includeSeason) return name.trim()
  if (!/^\d{4}-Q[1-4]$/.test(code)) return name
  const short = name.trim()
    .replace(/^\d{4}\s*好運跑步訓練營\s*[XＸ×]\s*/u, '')
    .replace(/^\d{4}\s*-?Q[1-4]\s*/u, '')
    .replace(/\s+/gu, '')
  return short ? code.replace('-', '') + short : name
}

/** Timetable labels are independent of the season-specific enrollment name. */
export function courseTimetableName(name: string, customName?: string) {
  if (customName?.trim()) return customName.trim()
  return name.trim()
    .replace(/^(?:\d{4}\s*-?\s*)?Q[1-4]\s*/iu, '')
    .replace(/^\d{4}\s*/u, '')
    .replace(/^好運跑步訓練營\s*[XＸ×]\s*/u, '')
    .trim()
}

const classKindSuffixes = [
  '初心補習班',
  '綜合體能訓練',
  '混合訓練',
  '夜跑班',
  '初階班',
  '早鳥班',
  '初心班',
  'PB班',
  'Beginner Class',
  'Mixed Training',
  'Night Run',
  'Early Bird',
  'PB Class',
]

const trailingMarks = /[\p{Extended_Pictographic}\uFE0F\u200D]+$/u
const weekdayPlace = /^(?:(?:週|周|星期)[一二三四五六日天])(?:新莊|新竹|竹北|竹市|竹南|台北|臺北|新北|苗栗|台中|臺中|桃園|高雄)/u

function graphemeCount(value: string) {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)].length
  }
  return Array.from(value).length
}

function canSplit(head: string, tail: string) {
  return graphemeCount(head) >= 2 && graphemeCount(tail) >= 2
}

function groupWords(core: string, marks: string) {
  const groups: string[] = []
  for (const token of core.split(/\s+/u).filter(Boolean)) {
    const previous = groups[groups.length - 1]
    if (previous && (graphemeCount(token) < 2 || graphemeCount(previous) < 2)) groups[groups.length - 1] = `${previous} ${token}`
    else groups.push(token)
  }
  if (marks && groups.length) groups[groups.length - 1] += marks
  return groups.length ? groups : [marks ? `${core}${marks}` : core]
}

/**
 * Break a timetable label only between complete phrases.
 * 週四新莊初階班 → 週四新莊 / 初階班. 好運跑班X混合訓練 → 好運跑班X / 混合訓練.
 * A phrase is never a single character, so the second line cannot be one orphaned word.
 */
export function courseTimetableTitlePhrases(name: string) {
  const text = name.trim()
  if (!text) return ['']

  const marks = text.match(trailingMarks)?.[0] ?? ''
  const core = (marks ? text.slice(0, -marks.length) : text).trimEnd()
  const withMarks = (tail: string) => `${tail}${marks}`

  for (const kind of classKindSuffixes) {
    if (!core.endsWith(kind)) continue
    const head = core.slice(0, -kind.length).trim()
    const tail = withMarks(kind)
    if (canSplit(head, tail)) return [head, tail]
  }

  const placed = core.match(weekdayPlace)
  if (placed) {
    const head = placed[0]
    const tail = withMarks(core.slice(head.length).trim())
    if (canSplit(head, tail)) return [head, tail]
  }

  if (/\s/u.test(core)) return groupWords(core, marks)
  return [text]
}
