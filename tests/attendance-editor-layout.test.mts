import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

test('closed attendance editor stays one element so the roster does not drop below the term table', () => {
  const source = readFileSync(new URL('../components/AttendanceEditorPanel.tsx', import.meta.url), 'utf8')
  assert.match(source, /if \(!open\) return <div className="min-w-0">\{children\}<\/div>/)
  assert.doesNotMatch(source, /if \(!open\) return <>/)
})
