-- V50: Dọn dữ liệu ghi danh và phiên theo dõi cảm xúc cũ của giảng viên trong chính khóa học của họ
-- (Giảng viên vào học trực tiếp khóa của mình mà không cần đăng ký, không tính là học viên và không ghi báo cáo cảm xúc).

-- 1. Xóa bucket thống kê cảm xúc phát sinh từ giảng viên trên khóa học của chính mình
DELETE sbs
FROM session_bucket_stats sbs
JOIN content_items ci ON sbs.content_item_id = ci.id
JOIN courses c ON ci.course_id = c.id
WHERE sbs.user_id = c.teacher_id;

-- 2. Xóa log cảm xúc, gợi ý thích ứng và phiên học phát sinh từ giảng viên trên khóa học của chính mình
DELETE el
FROM emotion_logs el
JOIN learning_sessions ls ON el.session_id = ls.id
JOIN content_items ci ON ls.content_item_id = ci.id
JOIN courses c ON ci.course_id = c.id
WHERE ls.user_id = c.teacher_id;

DELETE ad
FROM adaptive_suggestions ad
JOIN learning_sessions ls ON ad.session_id = ls.id
JOIN content_items ci ON ls.content_item_id = ci.id
JOIN courses c ON ci.course_id = c.id
WHERE ls.user_id = c.teacher_id;

DELETE ls
FROM learning_sessions ls
JOIN content_items ci ON ls.content_item_id = ci.id
JOIN courses c ON ci.course_id = c.id
WHERE ls.user_id = c.teacher_id;

-- 3. Xóa lượt xem video thưởng (reward) nếu giảng viên từng mở camera trên khóa học của chính mình
DELETE vva
FROM video_view_attempts vva
JOIN content_items ci ON vva.content_item_id = ci.id
JOIN courses c ON ci.course_id = c.id
WHERE vva.user_id = c.teacher_id;

-- 4. Xóa bản ghi ghi danh (enrollments) cũ của giảng viên vào chính khóa học của họ
DELETE e
FROM enrollments e
JOIN courses c ON e.course_id = c.id
WHERE e.user_id = c.teacher_id;
