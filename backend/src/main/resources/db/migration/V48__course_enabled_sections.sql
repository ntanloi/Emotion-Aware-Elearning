-- V48: Lưu danh sách phần học TOEIC chuẩn được thêm vào khoá học (enabled_sections)
-- giúp thêm phần học vào sidebar mà không cần tự động tạo Nhóm hoạt động rỗng ban đầu.
ALTER TABLE courses ADD COLUMN enabled_sections VARCHAR(500) NULL AFTER profile;
