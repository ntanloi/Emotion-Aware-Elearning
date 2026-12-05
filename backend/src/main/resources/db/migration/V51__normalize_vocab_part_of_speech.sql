-- V51: Chuẩn hóa dữ liệu từ loại cũ có dấu chấm cuối ("n.", "v.", "adj.", ...)
-- sang đúng tập chuẩn VOC-02 ("n", "v", "adj", "adv", "prep", "conj", "pron", "det", "interj", "phr").
UPDATE vocab_words
SET part_of_speech = LOWER(SUBSTRING(TRIM(part_of_speech), 1, CHAR_LENGTH(TRIM(part_of_speech)) - 1))
WHERE LOWER(TRIM(part_of_speech)) IN (
    'n.', 'v.', 'adj.', 'adv.', 'prep.', 'conj.', 'pron.', 'det.', 'interj.', 'phr.'
);
