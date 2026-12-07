import test from 'node:test'
import assert from 'node:assert/strict'
import {
  COURSE_RULES_OVERVIEW,
  COURSE_RULES_TABS,
  COURSE_RULE_SECTIONS,
  RULE_SEVERITY_META,
  filterCourseRules,
} from '../features/teacher/utils/courseRulesCatalog.js'

test('COURSE_RULES_TABS and COURSE_RULE_SECTIONS match the 11 tabs and 10 numbered groups cleanly', () => {
  assert.deepEqual(
    COURSE_RULES_TABS.map((t) => t.label),
    [
      'Tổng quan',
      'Thông tin khóa học',
      'Cấu trúc & điều kiện gửi duyệt',
      'Câu hỏi trắc nghiệm',
      'Part 1 - Part 7',
      'Từ vựng',
      'Ngữ pháp',
      'Chép chính tả',
      'Hình ảnh, âm thanh, video',
      'An toàn, bản quyền & độc bản',
      'AI hỗ trợ rà soát',
    ]
  )

  assert.equal(COURSE_RULE_SECTIONS.length, 10)
  assert.deepEqual(
    COURSE_RULE_SECTIONS.map((s) => s.id),
    COURSE_RULES_TABS.slice(1).map((t) => t.id)
  )

  const seenCodes = new Set()
  let totalRules = 0
  for (const sec of COURSE_RULE_SECTIONS) {
    assert.ok(sec.title)
    assert.ok(sec.subtitle)
    assert.ok(sec.rules.length > 0)
    for (const rule of sec.rules) {
      assert.equal(seenCodes.has(rule.code), false, `Duplicate rule code: ${rule.code}`)
      seenCodes.add(rule.code)
      assert.ok(RULE_SEVERITY_META[rule.severity], `Unknown severity for ${rule.code}: ${rule.severity}`)
      assert.ok(rule.title)
      assert.ok(rule.description)
      assert.ok(rule.howTo)
      totalRules++
    }
  }
  assert.equal(totalRules, 88)
})

test('RULE_SEVERITY_META and overview provide required labels and tooltips', () => {
  assert.equal(RULE_SEVERITY_META.REQUIRED.label, 'Bắt buộc')
  assert.equal(RULE_SEVERITY_META.REQUIRED.tooltip, 'Chưa đạt thì chưa thể gửi duyệt')
  assert.equal(RULE_SEVERITY_META.ERROR.label, 'Lỗi')
  assert.equal(RULE_SEVERITY_META.ERROR.tooltip, 'Cần sửa, Ban Quản trị sẽ xử lý khi thẩm định')
  assert.equal(RULE_SEVERITY_META.WARNING.label, 'Cảnh báo')
  assert.equal(RULE_SEVERITY_META.WARNING.tooltip, 'Nên chỉnh để khóa học đạt chất lượng tốt hơn')
  assert.equal(RULE_SEVERITY_META.INFO.label, 'Gợi ý')
  assert.equal(RULE_SEVERITY_META.INFO.tooltip, 'Khuyến nghị thêm, không ảnh hưởng việc duyệt')
  assert.ok(COURSE_RULES_OVERVIEW.intro.includes('STR-07'))
  assert.ok(COURSE_RULES_OVERVIEW.quickTip.includes('ít nhất 1 phần'))
})

test('filterCourseRules searches by code, accented/unaccented keyword, and handles empty results', () => {
  const byCode = filterCourseRules('STR-07')
  assert.equal(byCode.isSearching, true)
  assert.equal(byCode.totalMatches, 1)
  assert.equal(byCode.sections[0].rules[0].code, 'STR-07')

  const byCompactCode = filterCourseRules('p501')
  assert.equal(byCompactCode.totalMatches, 1)
  assert.equal(byCompactCode.sections[0].rules[0].code, 'P5-01')

  const byAccent = filterCourseRules('từ vựng')
  const byNoAccent = filterCourseRules('tu vung')
  assert.ok(byAccent.totalMatches >= 15)
  assert.equal(byNoAccent.totalMatches, byAccent.totalMatches)

  const byAudio = filterCourseRules('audio')
  assert.ok(byAudio.totalMatches > 0)

  const empty = filterCourseRules('khong-ton-tai-xyz-999')
  assert.equal(empty.isSearching, true)
  assert.equal(empty.totalMatches, 0)
  assert.deepEqual(empty.sections, [])
})
