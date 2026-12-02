import test from 'node:test'
import assert from 'node:assert/strict'
import {
  filterModerationIssues,
  getModerationIssueCounts,
  normalizeIssueSeverity,
} from '../features/admin/utils/moderationIssueFilters.js'

const sampleIssues = [
  { id: '1', ruleId: 'VOC-12', severity: 'ERROR' },
  { id: '2', ruleId: 'STR-01', severity: 'BLOCKER' },
  { id: '3', ruleId: 'VOC-13', severity: 'WARNING', decision: { decision: 'NEED_FIX' } },
  { id: '4', ruleId: 'STR-17', severity: 'INFO' },
]

test('normalizeIssueSeverity maps BLOCKER/ERROR, WARNING, and INFO consistently', () => {
  assert.equal(normalizeIssueSeverity('ERROR'), 'ERROR')
  assert.equal(normalizeIssueSeverity('blocker'), 'ERROR')
  assert.equal(normalizeIssueSeverity('WARNING'), 'WARNING')
  assert.equal(normalizeIssueSeverity('INFO'), 'INFO')
  assert.equal(normalizeIssueSeverity(''), 'INFO')
})

test('filterModerationIssues supports ALL, ERROR, WARNING, INFO, and NEED_FIX tabs', () => {
  assert.equal(filterModerationIssues(sampleIssues, 'ALL').length, 4)
  assert.deepEqual(
    filterModerationIssues(sampleIssues, 'ERROR').map((i) => i.id),
    ['1', '2']
  )
  assert.deepEqual(
    filterModerationIssues(sampleIssues, 'WARNING').map((i) => i.id),
    ['3']
  )
  assert.deepEqual(
    filterModerationIssues(sampleIssues, 'INFO').map((i) => i.id),
    ['4']
  )
  assert.deepEqual(
    filterModerationIssues(sampleIssues, 'NEED_FIX').map((i) => i.id),
    ['3']
  )
})

test('getModerationIssueCounts computes server and fallback counts including infoCount', () => {
  const fromIssues = getModerationIssueCounts(sampleIssues, null, null)
  assert.deepEqual(fromIssues, {
    errorCount: 2,
    warningCount: 1,
    infoCount: 1,
    needFixCount: 1,
  })

  const fromServer = getModerationIssueCounts(
    sampleIssues,
    { blockerCount: 1, errorCount: 1, warningCount: 4, infoCount: 3, needFixCount: 2 },
    null
  )
  assert.deepEqual(fromServer, {
    errorCount: 2,
    warningCount: 4,
    infoCount: 3,
    needFixCount: 2,
  })
})
