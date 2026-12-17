import assert from 'node:assert/strict'
import test from 'node:test'
import { courseDataWithDisplayOrder, normalizeWeekday, sortCourses } from '../lib/course-sort.ts'

test('weekday grouping accepts the published and editor weekday formats', () => {
  for (const value of ['週一', '周一', '星期一', ' 星期一 ']) assert.equal(normalizeWeekday(value), '週一')
  for (const value of ['週日', '周天', '星期日', '星期天']) assert.equal(normalizeWeekday(value), '週日')
  assert.equal(normalizeWeekday('待確認'), '待確認')
})

test('mixed weekday formats retain chronological course order', () => {
  const courses = [
    { name: 'Sunday', weekday: '星期天', location: '竹北', classTime: '09:00' },
    { name: 'Wednesday', weekday: '週三', location: '竹北', classTime: '19:00' },
    { name: 'Monday late', weekday: '周一', location: '竹北', classTime: '20:00' },
    { name: 'Monday early', weekday: '星期一', location: '竹北', classTime: '18:00' },
  ]
  assert.deepEqual(sortCourses(courses).map(course => course.name), ['Monday early', 'Monday late', 'Wednesday', 'Sunday'])
  assert.equal(courses[0].name, 'Sunday')
})

test('a saved display order rearranges one weekday without moving other days', () => {
  const courses = [
    { name: '週一班', weekday: '週一', location: '新竹縣', classTime: '19:27' },
    { name: '晚班', weekday: '週二', location: '台北', classTime: '19:00', displayOrder: 1 },
    { name: '早班', weekday: '週二', location: '新竹市', classTime: '06:00', displayOrder: 2 },
    { name: '中班', weekday: '週二', location: '新竹市', classTime: '21:00', displayOrder: 0 },
    { name: '週三班', weekday: '週三', location: '台北', classTime: '19:27' },
  ]
  assert.deepEqual(sortCourses(courses).map((course) => course.name), ['週一班', '中班', '晚班', '早班', '週三班'])
})

test('classes without a saved display order keep the location and time order', () => {
  const courses = [
    { name: '新竹晚班', weekday: '週二', location: '新竹市', classTime: '21:00' },
    { name: '台北班', weekday: '週二', location: '台北', classTime: '19:00' },
    { name: '新竹早班', weekday: '週二', location: '新竹市', classTime: '06:00' },
  ]
  assert.deepEqual(sortCourses(courses).map((course) => course.name), ['台北班', '新竹早班', '新竹晚班'])
})

test('display order is stored on the existing course record and invalid values are ignored', () => {
  const stored = courseDataWithDisplayOrder({ name: '範例班', weekday: '週二' }, 2)
  assert.deepEqual(stored, { name: '範例班', weekday: '週二', displayOrder: 2 })
  assert.equal(courseDataWithDisplayOrder({ name: '範例班' }, -1), null)
  assert.equal(courseDataWithDisplayOrder(null, 1), null)
})
