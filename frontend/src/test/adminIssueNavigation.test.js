import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveAdminIssueTarget } from '../features/admin/utils/adminIssueNavigation.js'

const samplePreviewData = {
  sections: [
    {
      sectionCode: 'VOCAB',
      title: 'Từ vựng',
      groups: [
        {
          id: 'grp-v1',
          title: 'Nhóm 1',
          items: [
            { id: 'item-vocab-1', title: 'Từ vựng: Flashcard (Nhóm 1)', type: 'VOCAB_SET' },
          ],
        },
      ],
      ungroupedItems: [],
    },
    {
      sectionCode: 'PART1',
      title: 'Part 1 - Mô tả tranh',
      groups: [
        {
          id: 'grp-p1',
          title: 'Nghe và mô tả tranh',
          items: [
            { id: 'item-video-1', title: 'Video bài giảng: Chiến lược', type: 'VIDEO_LECTURE' },
            { id: 'item-practice-1', title: 'Luyện tập: Trắc nghiệm format', type: 'PRACTICE_TEST' },
          ],
        },
        {
          id: 'grp-empty',
          title: 'Nhóm rỗng',
          items: [],
        },
      ],
      ungroupedItems: [],
    },
  ],
}

test('resolveAdminIssueTarget maps COURSE issues (like TXT-04) to course overview instead of 400 content-item preview', () => {
  const target = resolveAdminIssueTarget(
    {
      ruleId: 'TXT-04',
      targetType: 'COURSE',
      targetId: 'course-979a',
      message: "Mô tả khóa học chứa cam kết điểm số hoặc tuyên bố lộ đề thi: 'Cam kết đạt 900+ điểm'.",
    },
    { courseId: 'course-979a', previewData: samplePreviewData }
  )

  assert.equal(target.action, 'COURSE')
  assert.equal(target.anchorType, 'COURSE')
  assert.equal(target.anchorId, 'course-description-box')
})

test('resolveAdminIssueTarget resolves backend-mapped MEDIA, QUESTION, PASSAGE, and VOCAB_WORD issues to parent item preview + anchor', () => {
  const mediaTarget = resolveAdminIssueTarget(
    {
      ruleId: 'MED-01',
      targetType: 'MEDIA',
      targetId: 'media-audio-1',
      contentItemId: 'item-practice-1',
      anchorType: 'QUESTION',
      anchorId: 'q-101',
      targetTitle: 'Luyện tập: Trắc nghiệm format',
    },
    { courseId: 'course-979a', previewData: samplePreviewData }
  )
  assert.equal(mediaTarget.action, 'ITEM')
  assert.equal(mediaTarget.contentItemId, 'item-practice-1')
  assert.equal(mediaTarget.anchorType, 'QUESTION')
  assert.equal(mediaTarget.anchorId, 'q-101')

  const vocabTarget = resolveAdminIssueTarget(
    {
      ruleId: 'VOC-03',
      targetType: 'VOCAB_WORD',
      targetId: 'word-55',
      contentItemId: 'item-vocab-1',
      anchorType: 'VOCAB_WORD',
      anchorId: 'word-55',
    },
    { courseId: 'course-979a', previewData: samplePreviewData }
  )
  assert.equal(vocabTarget.action, 'ITEM')
  assert.equal(vocabTarget.contentItemId, 'item-vocab-1')
  assert.equal(vocabTarget.anchorType, 'VOCAB_WORD')
  assert.equal(vocabTarget.anchorId, 'word-55')
})

test('resolveAdminIssueTarget safely resolves SECTION and GROUP or prevents invalid 400 API calls', () => {
  const secTarget = resolveAdminIssueTarget(
    { ruleId: 'STR-07', targetType: 'SECTION', targetId: 'PART1' },
    { courseId: 'course-979a', previewData: samplePreviewData }
  )
  assert.equal(secTarget.action, 'ITEM')
  assert.equal(secTarget.contentItemId, 'item-practice-1')

  const emptyGroupTarget = resolveAdminIssueTarget(
    { ruleId: 'STR-08', targetType: 'GROUP', targetId: 'grp-empty' },
    { courseId: 'course-979a', previewData: samplePreviewData }
  )
  assert.equal(emptyGroupTarget.action, 'UNAVAILABLE')

  // Unmapped legacy MEDIA issue must NEVER pass raw mediaId as contentItemId
  const unmappedMediaTarget = resolveAdminIssueTarget(
    { ruleId: 'MED-01', targetType: 'MEDIA', targetId: 'unknown-media-uuid' },
    { courseId: 'course-979a', previewData: samplePreviewData }
  )
  assert.equal(unmappedMediaTarget.action, 'UNAVAILABLE')
})
