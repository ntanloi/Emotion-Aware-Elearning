/**
 * Bộ quy tắc soạn khóa học TOEIC dành cho giảng viên — đối chiếu trực tiếp với
 * các rule kiểm định cấu trúc & nội dung của backend (`STR`, `CM`, `P1-P7`, `X`,
 * `VOC`, `GRM`, `DIC`, `MED`, `TXT`, `DUP`, `AI`).
 */

export const RULE_SEVERITY_META = {
  REQUIRED: {
    key: 'REQUIRED',
    label: 'Bắt buộc',
    tooltip: 'Chưa đạt thì chưa thể gửi duyệt',
    overviewDesc:
      'Phải đạt trước khi gửi duyệt. Nút "Làm mới" ở cửa sổ điều kiện gửi duyệt sẽ kiểm tra lại các mục này (mã STR).',
    badgeBg: '#dbeafe',
    badgeColor: '#1d4ed8',
    badgeBorder: '#93c5fd',
    cardBg: '#eff6ff',
    cardBorder: '#bfdbfe',
  },
  ERROR: {
    key: 'ERROR',
    label: 'Lỗi',
    tooltip: 'Cần sửa, Ban Quản trị sẽ xử lý khi thẩm định',
    overviewDesc:
      'Lỗi nội dung. Sau khi bạn gửi duyệt, hệ thống rà soát toàn bộ khóa học và Ban Quản trị cần xử lý từng lỗi này.',
    badgeBg: '#fee2e2',
    badgeColor: '#b91c1c',
    badgeBorder: '#fca5a5',
    cardBg: '#fef2f2',
    cardBorder: '#fecaca',
  },
  WARNING: {
    key: 'WARNING',
    label: 'Cảnh báo',
    tooltip: 'Nên chỉnh để khóa học đạt chất lượng tốt hơn',
    overviewDesc:
      'Cảnh báo chất lượng. Không chặn duyệt nhưng nên chỉnh để khóa học được đánh giá tốt hơn.',
    badgeBg: '#fef3c7',
    badgeColor: '#b45309',
    badgeBorder: '#fcd34d',
    cardBg: '#fffbeb',
    cardBorder: '#fde68a',
  },
  INFO: {
    key: 'INFO',
    label: 'Gợi ý',
    tooltip: 'Khuyến nghị thêm, không ảnh hưởng việc duyệt',
    overviewDesc: 'Gợi ý bổ sung, thông tin tham khảo.',
    badgeBg: '#e0f2fe',
    badgeColor: '#0369a1',
    badgeBorder: '#7dd3fc',
    cardBg: '#f0f9ff',
    cardBorder: '#bae6fd',
  },
}

export const COURSE_RULES_OVERVIEW = {
  intro:
    'Hệ thống kiểm tra khóa học của bạn theo bộ quy tắc chung của nền tảng. Mỗi quy tắc có một mã (ví dụ STR-07, P5-01). Khi thấy một mã trong thông báo lỗi, bạn có thể tìm lại mã đó ở đây để biết cần sửa gì.',
  quickTip:
    'Mẹo nhanh: Bạn không cần soạn đủ mọi phần. Chỉ cần ít nhất 1 phần (ví dụ Từ vựng hoặc Part 5) đạt chuẩn là đã đủ điều kiện gửi duyệt. Các con số dưới đây là mức hiện hành và có thể được Ban Quản trị điều chỉnh.',
  formatHint: 'Mỗi quy tắc bên dưới hiển thị theo mẫu: mã · tên · mức độ, dòng mô tả, rồi dòng "Cách làm".',
}

export const COURSE_RULES_TABS = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'course-info', label: 'Thông tin khóa học' },
  { id: 'structure', label: 'Cấu trúc & điều kiện gửi duyệt' },
  { id: 'mc', label: 'Câu hỏi trắc nghiệm' },
  { id: 'parts', label: 'Part 1 - Part 7' },
  { id: 'vocab', label: 'Từ vựng' },
  { id: 'grammar', label: 'Ngữ pháp' },
  { id: 'dictation', label: 'Chép chính tả' },
  { id: 'media', label: 'Hình ảnh, âm thanh, video' },
  { id: 'safety', label: 'An toàn, bản quyền & độc bản' },
  { id: 'ai', label: 'AI hỗ trợ rà soát' },
]

export const COURSE_RULE_SECTIONS = [
  {
    id: 'course-info',
    number: 1,
    title: 'Thông tin khóa học',
    subtitle: 'Phần giới thiệu học viên nhìn thấy đầu tiên khi tìm khóa học.',
    rules: [
      {
        code: 'STR-01',
        title: 'Tên khóa học',
        severity: 'REQUIRED',
        description:
          'Tên dài từ 5 đến 120 ký tự và phải có chữ hoặc số, không được chỉ gồm ký tự đặc biệt.',
        howTo: 'Nêu rõ mục tiêu và đối tượng, ví dụ: "TOEIC Listening Part 1-4 cho người mới bắt đầu".',
      },
      {
        code: 'STR-02',
        title: 'Mô tả khóa học',
        severity: 'REQUIRED',
        description: 'Phần mô tả cần tối thiểu 100 ký tự chữ thuần (không tính định dạng).',
        howTo: 'Viết rõ khóa học dành cho ai, học xong đạt được gì và học theo phương pháp nào.',
      },
      {
        code: 'STR-03',
        title: 'Ảnh bìa',
        severity: 'REQUIRED',
        description: 'Khóa học phải có ảnh bìa minh họa.',
        howTo: 'Tải ảnh bìa tỷ lệ 16:9, rõ nét, định dạng JPG, PNG hoặc WebP.',
      },
      {
        code: 'STR-04',
        title: 'Giá bán',
        severity: 'REQUIRED',
        description:
          'Nếu bán có phí, giá tối thiểu là 10.000đ. Giá gốc (gạch ngang) không được thấp hơn giá bán.',
        howTo: 'Đặt giá từ 10.000đ trở lên, hoặc để giá 0đ nếu hệ thống đang cho phép khóa học miễn phí.',
      },
      {
        code: 'TXT-06',
        title: 'Cách trình bày tiêu đề',
        severity: 'WARNING',
        description:
          'Tiêu đề không quá 3 emoji, không viết HOA gần hết (trên 60% chữ cái), không lặp một ký tự từ 6 lần liên tiếp.',
        howTo: 'Chỉ viết hoa chữ cái đầu và tên riêng, dùng ít biểu tượng để tiêu đề trang nhã.',
      },
      {
        code: 'TXT-07',
        title: 'Tiếng Việt có dấu',
        severity: 'WARNING',
        description:
          'Mô tả khóa học không nên viết tiếng Việt không dấu (ví dụ "khoa hoc toeic cho nguoi moi").',
        howTo: 'Viết tiếng Việt có dấu đầy đủ và đúng chính tả.',
      },
      {
        code: 'DUP-03',
        title: 'Tên không trùng khóa khác',
        severity: 'WARNING',
        description: 'Tên khóa học không nên trùng với khóa đã được xuất bản trên hệ thống.',
        howTo: 'Thêm điểm riêng vào tên như trình độ, mục tiêu điểm hoặc đối tượng học viên.',
      },
    ],
  },
  {
    id: 'structure',
    number: 2,
    title: 'Cấu trúc & điều kiện gửi duyệt',
    subtitle:
      'Các điều kiện tối thiểu của từng phần. Bạn không cần soạn đủ mọi phần, chỉ cần ít nhất 1 phần đạt chuẩn là có thể gửi duyệt.',
    rules: [
      {
        code: 'STR-05',
        title: 'Có ít nhất 1 phần nội dung',
        severity: 'REQUIRED',
        description: 'Khóa học cần mở và soạn ít nhất 1 phần bất kỳ (Từ vựng, Ngữ pháp, Part 1-7, Chính tả...).',
        howTo: 'Chọn một phần ở mục Nội dung rồi bấm "Bắt đầu soạn".',
      },
      {
        code: 'STR-06',
        title: 'Mỗi Part có video bài giảng',
        severity: 'REQUIRED',
        description: 'Mỗi Part 1-7 đã mở cần ít nhất 1 video bài giảng nằm trong một nhóm hoạt động.',
        howTo: 'Thêm hoạt động "Video bài giảng" và gắn video hợp lệ cho Part đó.',
      },
      {
        code: 'STR-07',
        title: 'Số câu hỏi tối thiểu của từng Part',
        severity: 'REQUIRED',
        description:
          'Part 1: 6 câu · Part 2: 25 câu · Part 3: 39 câu (13 hội thoại) · Part 4: 30 câu (10 bài nói) · Part 5: 30 câu · Part 6: 16 câu (4 đoạn) · Part 7: 54 câu. Câu hỏi đã tắt không được tính.',
        howTo: 'Hệ thống báo còn thiếu bao nhiêu câu, hãy bổ sung đúng số đó.',
      },
      {
        code: 'STR-08',
        title: 'Nhóm hoạt động không để trống',
        severity: 'REQUIRED',
        description: 'Mỗi nhóm hoạt động cần ít nhất 1 bài học hoặc bài luyện tập bên trong.',
        howTo: 'Thêm hoạt động vào nhóm hoặc xóa nhóm trống.',
      },
      {
        code: 'STR-09',
        title: 'Phần Từ vựng',
        severity: 'REQUIRED',
        description: 'Tối thiểu 50 từ không trùng nhau, trong đó có ít nhất 1 bộ từ chứa từ 10 từ trở lên.',
        howTo: 'Bổ sung từ vựng hoặc gộp các bộ nhỏ cho đến khi đủ.',
      },
      {
        code: 'STR-10',
        title: 'Phần Ngữ pháp',
        severity: 'REQUIRED',
        description:
          'Tối thiểu 8 chủ điểm ngữ pháp khác nhau. Mỗi bài phải chọn đúng chủ điểm trong danh mục và dài ít nhất 800 ký tự.',
        howTo: 'Soạn thêm bài cho các chủ điểm còn thiếu, đảm bảo mỗi bài đủ công thức, cách dùng và ví dụ.',
      },
      {
        code: 'STR-11',
        title: 'Phần Chính tả',
        severity: 'REQUIRED',
        description: 'Cần ít nhất 1 bộ chính tả với tối thiểu 10 câu có file âm thanh.',
        howTo: 'Tạo bộ chính tả hoặc tự sinh đề từ bộ từ vựng, nhớ kèm audio.',
      },
      {
        code: 'STR-12',
        title: 'Video bài giảng hợp lệ',
        severity: 'REQUIRED',
        description:
          'Bài video phải gắn file video và dài ít nhất 120 giây. Nếu hệ thống chưa đọc được thời lượng sẽ hiện cảnh báo.',
        howTo: 'Tải lại video đúng định dạng, nội dung đủ dài để truyền đạt kiến thức.',
      },
      {
        code: 'STR-13',
        title: 'Bài luyện tập đủ câu',
        severity: 'REQUIRED',
        description: 'Mỗi bài luyện tập (Practice Test) cần ít nhất 5 câu hỏi.',
        howTo: 'Thêm câu hỏi vào bài luyện tập hoặc chọn thêm từ ngân hàng câu hỏi.',
      },
      {
        code: 'STR-15',
        title: 'Đủ phần theo định dạng khóa',
        severity: 'WARNING',
        description:
          'Khóa Đầy đủ cần Part 1-7, Từ vựng và Ngữ pháp. Khóa Listening cần Part 1-4. Khóa Reading cần Part 5-7. Khóa chuyên đề không bắt buộc phần nào.',
        howTo: 'Soạn thêm phần còn thiếu hoặc chuyển sang định dạng Khóa chuyên đề.',
      },
      {
        code: 'STR-17',
        title: 'Số câu khuyến nghị',
        severity: 'INFO',
        description:
          'Để học viên luyện tốt, nên có: Part 1: 18 · Part 2: 50 · Part 3: 78 · Part 4: 60 · Part 5: 60 · Part 6: 32 · Part 7: 108 câu.',
        howTo: 'Bổ sung dần để tăng giá trị cho khóa học, không bắt buộc.',
      },
    ],
  },
  {
    id: 'mc',
    number: 3,
    title: 'Câu hỏi trắc nghiệm',
    subtitle: 'Áp dụng cho mọi câu hỏi trắc nghiệm trong khóa học.',
    rules: [
      {
        code: 'CM-01',
        title: 'Đúng 1 đáp án đúng',
        severity: 'ERROR',
        description: 'Mỗi câu trắc nghiệm phải đánh dấu chính xác 1 đáp án đúng, không thiếu và không nhiều hơn.',
        howTo: 'Mở câu hỏi và chọn lại đáp án đúng duy nhất.',
      },
      {
        code: 'CM-02',
        title: 'Nhãn đáp án liên tục',
        severity: 'ERROR',
        description: 'Nhãn phải là A-B-C-D liên tiếp (riêng Part 2 chỉ có A-B-C).',
        howTo: 'Kiểm tra lại nhãn và số lượng lựa chọn của câu hỏi.',
      },
      {
        code: 'CM-03',
        title: 'Lựa chọn không để trống',
        severity: 'ERROR',
        description: 'Mọi lựa chọn đều phải có nội dung.',
        howTo: 'Điền nội dung cho lựa chọn trống hoặc xóa lựa chọn thừa.',
      },
      {
        code: 'CM-04',
        title: 'Lựa chọn không trùng nhau',
        severity: 'ERROR',
        description: 'Các lựa chọn trong cùng một câu không được giống hệt nội dung.',
        howTo: 'Sửa lại để mỗi phương án khác biệt rõ ràng.',
      },
      {
        code: 'CM-08',
        title: 'Lời giải khớp với đáp án',
        severity: 'ERROR',
        description: 'Nếu lời giải nhắc "chọn B" thì đáp án được đánh dấu đúng cũng phải là B.',
        howTo: 'Đối chiếu lại đáp án đúng và nội dung giải thích.',
      },
      {
        code: 'CM-09',
        title: 'Không trùng đề',
        severity: 'ERROR',
        description: 'Không có hai câu hỏi trùng hoàn toàn nội dung đề trong cùng khóa học.',
        howTo: 'Đổi nội dung hoặc xóa câu trùng.',
      },
      {
        code: 'CM-10',
        title: 'Đề câu hỏi không để trống',
        severity: 'ERROR',
        description: 'Câu hỏi phải có nội dung đề. Riêng Part 1 và Part 2 được phép chỉ có audio.',
        howTo: 'Nhập nội dung đề hoặc tải audio nếu là câu nghe Part 1, Part 2.',
      },
      {
        code: 'CM-05',
        title: 'Đáp án phân bố đều',
        severity: 'WARNING',
        description:
          'Với bài luyện tập từ 20 câu trở lên: không để một đáp án chiếm trên 45% số câu, và không để 8 câu liên tiếp cùng một đáp án.',
        howTo: 'Đảo vị trí đáp án đúng để trải đều A, B, C, D.',
      },
      {
        code: 'CM-06',
        title: 'Không để đáp án đúng luôn dài nhất',
        severity: 'WARNING',
        description:
          'Với bài từ 20 câu trở lên, nếu hơn 60% câu có đáp án đúng là phương án dài nhất thì học viên có thể đoán mò.',
        howTo: 'Cân bằng độ dài giữa đáp án đúng và đáp án nhiễu.',
      },
      {
        code: 'CM-07',
        title: 'Có lời giải thích đầy đủ',
        severity: 'WARNING',
        description: 'Lời giải dài ít nhất 15 ký tự và ít nhất 90% câu trong bài luyện tập có lời giải.',
        howTo: 'Giải thích vì sao chọn đáp án này và chỉ ra bẫy thường gặp.',
      },
      {
        code: 'CM-11',
        title: 'Không dùng đáp án kiểu "tất cả các đáp án"',
        severity: 'WARNING',
        description:
          'Đề TOEIC chuẩn không có các lựa chọn như "All of the above", "None of the above", "A and B", "Tất cả các đáp án", "Không có đáp án nào".',
        howTo: 'Thay bằng phương án cụ thể.',
      },
    ],
  },
  {
    id: 'parts',
    number: 4,
    title: 'Part 1 - Part 7',
    subtitle: 'Quy chuẩn theo từng phần của đề thi TOEIC.',
    rules: [
      {
        code: 'P1-01',
        title: 'Part 1 - Mô tả tranh',
        severity: 'ERROR',
        description: 'Mỗi câu cần có ảnh minh họa, audio và đúng 4 lựa chọn A-D.',
        howTo: 'Tải ảnh tranh và audio đọc 4 câu mô tả cho từng câu hỏi.',
      },
      {
        code: 'P2-01',
        title: 'Part 2 - Hỏi đáp',
        severity: 'ERROR',
        description: 'Mỗi câu cần có audio và đúng 3 lựa chọn A-C. Nếu phần đề viết quá 25 từ sẽ có cảnh báo.',
        howTo: 'Xóa lựa chọn D thừa; giữ đề ngắn như câu hỏi hoặc nhận định trong đề thi thật.',
      },
      {
        code: 'P3-01',
        title: 'Part 3 - Hội thoại',
        severity: 'ERROR',
        description:
          'Mỗi đoạn hội thoại cần audio, lời thoại (transcript) và đúng 3 câu hỏi, mỗi câu 4 lựa chọn. Lời thoại nên dài 40-200 từ, đề mỗi câu không quá 25 từ.',
        howTo: 'Gắn đủ 3 câu hỏi cho mỗi hội thoại, tải audio và nhập transcript.',
      },
      {
        code: 'P4-01',
        title: 'Part 4 - Bài nói ngắn',
        severity: 'ERROR',
        description:
          'Mỗi bài nói cần audio, lời thoại và đúng 3 câu hỏi, mỗi câu 4 lựa chọn. Lời thoại nên dài 60-250 từ.',
        howTo: 'Gắn đủ 3 câu hỏi cho mỗi bài nói, tải audio và nhập transcript.',
      },
      {
        code: 'P5-01',
        title: 'Part 5 - Hoàn thành câu',
        severity: 'ERROR',
        description:
          'Câu phải có đề và đúng 1 chỗ trống (viết _______ hoặc ( )). Độ dài nên từ 6-60 từ, các lựa chọn không được giống nhau và câu không gắn với đoạn văn.',
        howTo: 'Thêm ký hiệu chỗ trống đúng 1 vị trí; viết 4 phương án khác nhau.',
      },
      {
        code: 'P6-01',
        title: 'Part 6 - Điền đoạn văn',
        severity: 'ERROR',
        description:
          'Câu hỏi phải gắn với đoạn văn. Đoạn văn cần có nội dung và tối thiểu 3 chỗ trống được đánh số như (131), [132]; số câu hỏi phải khớp số chỗ trống. Chuẩn TOEIC là 4 chỗ trống mỗi đoạn, đoạn dài khoảng 60-200 từ.',
        howTo: 'Đánh số chỗ trống như "(131)" và tạo mỗi câu hỏi tương ứng một chỗ trống.',
      },
      {
        code: 'P7-01',
        title: 'Part 7 - Đọc hiểu',
        severity: 'ERROR',
        description:
          'Câu hỏi phải gắn với bài đọc dài ít nhất 40 từ. Mỗi bài nên có 2-5 câu hỏi, đề mỗi câu không quá 40 từ. Câu hỏi chèn câu cần có đủ vị trí [1], [2], [3], [4] trong bài; câu hỏi đồng nghĩa với từ "..." thì từ đó phải có trong bài.',
        howTo: 'Bổ sung nội dung bài đọc và kiểm tra lại các vị trí hoặc từ được hỏi.',
      },
      {
        code: 'X-01',
        title: 'Câu hỏi xếp đúng Part',
        severity: 'WARNING',
        description:
          'Câu trong Part 5 mà không có chỗ trống, hoặc câu trong Part 2 dài bất thường, có thể bị xếp nhầm Part.',
        howTo: 'Chuyển câu hỏi sang đúng Part.',
      },
      {
        code: 'MED-05',
        title: 'Độ dài audio Listening',
        severity: 'WARNING',
        description: 'Audio mỗi câu Part 1 không quá 30 giây, Part 2 không quá 40 giây.',
        howTo: 'Kiểm tra xem có tải nhầm file audio dài của phần khác không.',
      },
    ],
  },
  {
    id: 'vocab',
    number: 5,
    title: 'Từ vựng',
    subtitle: 'Mỗi từ vựng là một thẻ học: từ, từ loại, phiên âm, nghĩa, ví dụ và phát âm.',
    rules: [
      {
        code: 'VOC-01',
        title: 'Định dạng từ',
        severity: 'ERROR',
        description:
          'Từ không để trống, tối đa 40 ký tự, chỉ gồm chữ cái tiếng Anh, khoảng trắng, gạch nối hoặc dấu nháy đơn.',
        howTo: 'Bỏ số hoặc ký tự đặc biệt; nếu là cụm dài hãy tách ra.',
      },
      {
        code: 'VOC-02',
        title: 'Từ loại hợp lệ',
        severity: 'ERROR',
        description: 'Từ loại phải thuộc: n, v, adj, adv, prep, conj, pron, det, interj, phr.',
        howTo: 'Chọn từ loại trong danh sách chuẩn.',
      },
      {
        code: 'VOC-03',
        title: 'Nghĩa tiếng Việt',
        severity: 'ERROR',
        description: 'Phải có nghĩa tiếng Việt, không trùng với từ tiếng Anh. Nếu viết không dấu sẽ có cảnh báo.',
        howTo: 'Viết nghĩa tiếng Việt có dấu, chính xác và dễ hiểu.',
      },
      {
        code: 'VOC-05',
        title: 'Có câu ví dụ',
        severity: 'ERROR',
        description: 'Mỗi từ cần ít nhất 1 câu ví dụ tiếng Anh kèm bản dịch tiếng Việt.',
        howTo: 'Thêm câu ví dụ gắn với ngữ cảnh công sở hoặc đời sống TOEIC.',
      },
      {
        code: 'VOC-06',
        title: 'Ví dụ có chứa từ đang học',
        severity: 'ERROR',
        description: 'Câu ví dụ phải có chứa chính từ vựng đó (cho phép biến thể như chia thì, số nhiều).',
        howTo: 'Viết lại câu ví dụ để dùng đúng từ đang học.',
      },
      {
        code: 'VOC-08',
        title: 'Từ có trong từ điển',
        severity: 'ERROR',
        description: 'Từ được kiểm tra với từ điển WordNet, từ không tồn tại có thể do viết sai chính tả.',
        howTo: 'Rà lại chính tả của từ.',
      },
      {
        code: 'VOC-09',
        title: 'Từ loại khớp từ điển',
        severity: 'ERROR',
        description: 'Từ loại khai báo cần phù hợp với từ điển.',
        howTo: 'Chỉnh lại từ loại theo nghĩa sử dụng trong bài.',
      },
      {
        code: 'VOC-10',
        title: 'Không trùng trong một bộ',
        severity: 'ERROR',
        description: 'Không có từ lặp lại trong cùng một bộ từ vựng.',
        howTo: 'Xóa hoặc thay từ trùng.',
      },
      {
        code: 'VOC-12',
        title: 'Có audio phát âm',
        severity: 'ERROR',
        description: 'Mỗi từ cần ít nhất 1 file phát âm, giọng Anh-Anh (UK) hoặc Anh-Mỹ (US).',
        howTo: 'Tải audio hoặc dùng chức năng tạo phát âm.',
      },
      {
        code: 'VOC-04',
        title: 'Phiên âm IPA',
        severity: 'WARNING',
        description: 'Phiên âm cần đặt trong dấu gạch chéo /.../ hoặc ngoặc vuông [...].',
        howTo: 'Ví dụ: /kəmˈpjuːtə/.',
      },
      {
        code: 'VOC-07',
        title: 'Độ dài câu ví dụ',
        severity: 'WARNING',
        description: 'Câu ví dụ tiếng Anh nên dài 4-35 từ.',
        howTo: 'Viết câu vừa đủ, dễ đọc, dễ nhớ.',
      },
      {
        code: 'VOC-13',
        title: 'Phiên âm hợp lý',
        severity: 'WARNING',
        description: 'Phiên âm có dấu hiệu bất thường so với từ điển phát âm chuẩn.',
        howTo: 'Đối chiếu lại với Oxford hoặc Cambridge.',
      },
      {
        code: 'VOC-14',
        title: 'Từ thông dụng với TOEIC',
        severity: 'WARNING',
        description: 'Từ có tần suất sử dụng rất thấp (cổ hoặc ít dùng) ít hữu ích cho thi TOEIC.',
        howTo: 'Ưu tiên từ vựng công sở, kinh doanh, giao tiếp quốc tế.',
      },
      {
        code: 'VOC-15',
        title: 'Kích thước bộ từ',
        severity: 'WARNING',
        description: 'Mỗi bộ từ vựng nên có 10-40 từ.',
        howTo: 'Chia nhỏ hoặc gộp bộ để mỗi buổi học vừa sức.',
      },
      {
        code: 'VOC-11',
        title: 'Từ xuất hiện ở nhiều bộ',
        severity: 'INFO',
        description: 'Một từ xuất hiện ở nhiều bộ khác nhau trong cùng khóa học.',
        howTo: 'Chỉ cần xem lại nếu muốn chia từ theo chủ đề riêng biệt.',
      },
    ],
  },
  {
    id: 'grammar',
    number: 6,
    title: 'Ngữ pháp',
    subtitle: 'Mỗi bài ngữ pháp gắn với một chủ điểm TOEIC trong danh mục chuẩn.',
    rules: [
      {
        code: 'GRM-01',
        title: 'Gắn chủ điểm ngữ pháp',
        severity: 'ERROR',
        description: 'Mỗi bài phải chọn mã chủ điểm (topic) có trong danh mục của hệ thống.',
        howTo: 'Chọn chủ điểm trong danh sách gợi ý, ví dụ thì hiện tại đơn, mệnh đề quan hệ.',
      },
      {
        code: 'GRM-02',
        title: 'Độ dài bài ngữ pháp',
        severity: 'ERROR',
        description: 'Nội dung tối thiểu 800 ký tự chữ thuần.',
        howTo: 'Bổ sung công thức, cách dùng, ví dụ và bài tập minh họa.',
      },
      {
        code: 'GRM-03',
        title: 'Bố cục bài viết',
        severity: 'WARNING',
        description: 'Bài nên có ít nhất 2 trong 3 phần: Công thức/Cấu trúc, Ví dụ, Lưu ý/Mẹo làm bài.',
        howTo: 'Đặt các tiêu đề mục rõ ràng như "Cấu trúc", "Ví dụ", "Lưu ý".',
      },
      {
        code: 'GRM-04',
        title: 'Số câu ví dụ',
        severity: 'WARNING',
        description: 'Mỗi bài có ít nhất 3 câu ví dụ tiếng Anh.',
        howTo: 'Thêm câu ví dụ thực tế minh họa cấu trúc.',
      },
      {
        code: 'GRM-05',
        title: 'Ví dụ đúng ngữ pháp',
        severity: 'WARNING',
        description:
          'Câu ví dụ tiếng Anh được kiểm tra lỗi chính tả, ngữ pháp. Nếu cố ý viết câu sai để minh họa, hãy đánh dấu rõ bằng (sai), (incorrect), "Wrong:", "Incorrect:" hoặc ký hiệu ✗.',
        howTo: 'Sửa theo gợi ý của hệ thống hoặc đánh dấu câu sai có chủ đích.',
      },
      {
        code: 'GRM-06',
        title: 'Nội dung đúng chủ điểm',
        severity: 'WARNING',
        description: 'Bài viết cần chứa các từ khóa đặc trưng của chủ điểm đã chọn.',
        howTo: 'Kiểm tra bạn đã chọn đúng chủ điểm và bài có nói đúng nội dung đó.',
      },
      {
        code: 'GRM-07',
        title: 'Có bài thực hành',
        severity: 'WARNING',
        description: 'Chủ điểm có bài lý thuyết nên có ít nhất 1 bài luyện tập đi kèm.',
        howTo: 'Tạo bài luyện tập áp dụng trực tiếp chủ điểm này.',
      },
      {
        code: 'GRM-10',
        title: 'Không trùng bài',
        severity: 'WARNING',
        description: 'Hai bài cùng chủ điểm không nên có nội dung giống nhau.',
        howTo: 'Hợp nhất hoặc xóa bớt một bài.',
      },
      {
        code: 'GRM-08',
        title: 'Độ bao phủ chủ điểm',
        severity: 'INFO',
        description:
          'Hệ thống thống kê khóa học đã bao quát bao nhiêu chủ điểm TOEIC trọng điểm (khuyến nghị khoảng 70% trở lên).',
        howTo: 'Bổ sung thêm chủ điểm nếu muốn khóa học toàn diện hơn.',
      },
    ],
  },
  {
    id: 'dictation',
    number: 7,
    title: 'Chép chính tả',
    subtitle: 'Học viên nghe audio và gõ lại câu tiếng Anh.',
    rules: [
      {
        code: 'DIC-01',
        title: 'Có audio',
        severity: 'ERROR',
        description: 'Mỗi câu chính tả phải có file âm thanh.',
        howTo: 'Tải audio hoặc tạo audio cho câu.',
      },
      {
        code: 'DIC-02',
        title: 'Độ dài câu',
        severity: 'WARNING',
        description: 'Mỗi câu nên dài 3-30 từ để vừa sức nghe và gõ lại.',
        howTo: 'Tách câu quá dài hoặc bổ sung câu quá ngắn.',
      },
      {
        code: 'DIC-03',
        title: 'Câu tiếng Anh sạch',
        severity: 'WARNING',
        description: 'Câu chỉ gồm chữ, số và dấu câu thông dụng, không lẫn ký tự lỗi font hoặc ngôn ngữ khác.',
        howTo: 'Xóa ký tự lạ.',
      },
      {
        code: 'DIC-04',
        title: 'Đúng chính tả, ngữ pháp',
        severity: 'WARNING',
        description: 'Câu được kiểm tra lỗi chính tả và ngữ pháp tiếng Anh.',
        howTo: 'Sửa theo gợi ý của hệ thống.',
      },
    ],
  },
  {
    id: 'media',
    number: 8,
    title: 'Hình ảnh, âm thanh, video',
    subtitle: 'Tệp tải lên cần hợp lệ và đúng chất lượng cơ bản.',
    rules: [
      {
        code: 'MED-01',
        title: 'Âm thanh hợp lệ',
        severity: 'ERROR',
        description: 'File audio phải có đường dẫn hợp lệ và dài từ 2 đến 600 giây.',
        howTo: 'Tải lại file nếu quá ngắn, quá dài hoặc bị lỗi.',
      },
      {
        code: 'MED-02',
        title: 'Hình ảnh hợp lệ',
        severity: 'ERROR',
        description: 'Chỉ nhận ảnh định dạng JPG, JPEG, PNG hoặc WebP.',
        howTo: 'Chuyển đổi ảnh sang một trong các định dạng trên.',
      },
      {
        code: 'MED-03',
        title: 'Video đủ dài',
        severity: 'ERROR',
        description: 'Video bài giảng cần dài ít nhất 120 giây.',
        howTo: 'Dùng video có nội dung đầy đủ.',
      },
      {
        code: 'MED-04',
        title: 'Tệp từ giảng viên khác',
        severity: 'WARNING',
        description: 'Tệp media có nguồn gốc được tải lên bởi tài khoản giảng viên khác.',
        howTo: 'Chỉ dùng khi bạn có quyền sử dụng tài nguyên đó.',
      },
    ],
  },
  {
    id: 'safety',
    number: 9,
    title: 'An toàn, bản quyền & độc bản',
    subtitle: 'Nội dung giảng dạy cần phù hợp môi trường giáo dục và tôn trọng bản quyền.',
    rules: [
      {
        code: 'TXT-01',
        title: 'Không để thông tin liên hệ cá nhân',
        severity: 'ERROR',
        description:
          "Không đưa số điện thoại, email cá nhân vào nội dung. Liên kết ngoài (kể cả Zalo, Telegram) chỉ nhận từ YouTube, Cambridge, Oxford Learner's, Merriam-Webster.",
        howTo: 'Xóa thông tin liên hệ; chỉ dẫn link từ các nguồn tham khảo được chấp thuận.',
      },
      {
        code: 'TXT-02',
        title: 'Ngôn từ phù hợp',
        severity: 'ERROR',
        description: 'Không dùng từ ngữ thô tục hoặc không phù hợp môi trường sư phạm.',
        howTo: 'Thay bằng cách diễn đạt lịch sự.',
      },
      {
        code: 'TXT-03',
        title: 'Không quảng cáo, cá độ, lừa đảo',
        severity: 'ERROR',
        description: 'Không đưa nội dung quảng cáo thương mại, cá độ hoặc dấu hiệu lừa đảo.',
        howTo: 'Gỡ nội dung này khỏi khóa học.',
      },
      {
        code: 'TXT-04',
        title: 'Không cam kết điểm số hay lộ đề',
        severity: 'ERROR',
        description: 'Không viết kiểu "cam kết 900+ TOEIC", "bao đậu", "lộ đề thi".',
        howTo: 'Mô tả mục tiêu học tập khách quan, ví dụ "giúp nắm vững 8 chủ điểm ngữ pháp trọng tâm".',
      },
      {
        code: 'TXT-09',
        title: 'Không chứa mã không an toàn',
        severity: 'ERROR',
        description: 'Không dùng thẻ script, iframe, sự kiện JavaScript hoặc liên kết javascript: trong nội dung.',
        howTo: 'Dùng định dạng văn bản thông thường.',
      },
      {
        code: 'TXT-05',
        title: 'Không để nội dung giữ chỗ',
        severity: 'WARNING',
        description:
          'Không để các nội dung tạm như "lorem ipsum", "test test", "nội dung ở đây", "chèn nội dung", "placeholder".',
        howTo: 'Hoàn thiện nội dung thật trước khi gửi duyệt.',
      },
      {
        code: 'TXT-10',
        title: 'Dấu hiệu bản quyền',
        severity: 'WARNING',
        description: 'Nội dung có tuyên bố như "All rights reserved", "bản quyền thuộc về", "nghiêm cấm sao chép".',
        howTo: 'Chỉ dùng tài liệu do bạn biên soạn hoặc có giấy phép sử dụng hợp pháp.',
      },
      {
        code: 'TXT-11',
        title: 'Chính tả câu hỏi tiếng Anh',
        severity: 'WARNING',
        description: 'Câu hỏi tiếng Anh được kiểm tra chính tả và ngữ pháp, hệ thống cảnh báo khi có nghi vấn lỗi.',
        howTo: 'Sửa theo gợi ý, bỏ qua nếu là lỗi cố ý của câu hỏi.',
      },
      {
        code: 'DUP-02',
        title: 'Không trùng khóa khác',
        severity: 'WARNING',
        description: 'Câu hỏi không nên giống câu hỏi của khóa học khác đã xuất bản.',
        howTo: 'Biên soạn lại hoặc đổi ngữ cảnh câu hỏi.',
      },
      {
        code: 'DUP-05',
        title: 'Không lặp nguyên văn bài học',
        severity: 'WARNING',
        description: 'Nội dung hai bài học không được trùng nguyên văn.',
        howTo: 'Chỉnh lại để mỗi bài có nội dung riêng.',
      },
    ],
  },
  {
    id: 'ai',
    number: 10,
    title: 'AI hỗ trợ rà soát',
    subtitle:
      'Các kiểm tra thông minh chạy khi tính năng AI được bật. Kết quả là gợi ý, quyết định cuối cùng thuộc về Ban Quản trị.',
    rules: [
      {
        code: 'AI-01',
        title: 'Đáp án có hợp lý không',
        severity: 'ERROR',
        description: 'AI giải độc lập và so với đáp án bạn chọn; nếu khác nhau với độ tin cậy cao, câu hỏi bị đánh dấu.',
        howTo: 'Kiểm tra lại đáp án đúng và lời giải.',
      },
      {
        code: 'AI-06',
        title: 'Nội dung an toàn theo ngữ cảnh',
        severity: 'ERROR',
        description: 'AI phát hiện nội dung xúc phạm hoặc không an toàn mà bộ lọc từ khóa chưa bắt được.',
        howTo: 'Chỉnh sửa hoặc gỡ phần bị nêu.',
      },
      {
        code: 'AI-02',
        title: 'Câu hỏi mơ hồ',
        severity: 'WARNING',
        description: 'Câu hỏi có thể có nhiều hơn 1 đáp án đúng hoặc thiếu ngữ cảnh.',
        howTo: 'Bổ sung ngữ cảnh hoặc chỉnh đáp án nhiễu.',
      },
      {
        code: 'AI-03',
        title: 'Chất lượng lời giải',
        severity: 'WARNING',
        description: 'Lời giải có chỗ sai hoặc mâu thuẫn với đáp án.',
        howTo: 'Sửa lời giải cho đúng bản chất.',
      },
      {
        code: 'AI-04',
        title: 'Bài giảng khớp chủ điểm',
        severity: 'WARNING',
        description: 'Nội dung bài ngữ pháp khớp với chủ điểm đã chọn và không có quy tắc nào bị phát biểu sai.',
        howTo: 'Chỉnh tiêu đề, nội dung hoặc chủ điểm cho khớp nhau.',
      },
      {
        code: 'AI-05',
        title: 'Nghĩa từ vựng chính xác',
        severity: 'WARNING',
        description: 'Nghĩa tiếng Việt có chuẩn và đúng loại từ hay không.',
        howTo: 'Xem gợi ý và chỉnh lại nghĩa.',
      },
      {
        code: 'AI-08',
        title: 'Mô tả khớp số liệu thực tế',
        severity: 'WARNING',
        description: 'Những con số trong mô tả khóa học (ví dụ "500 câu hỏi", "10 bộ từ vựng") phải khớp nội dung thật.',
        howTo: 'Cập nhật mô tả theo số liệu chính xác.',
      },
      {
        code: 'AI-07',
        title: 'Văn phong TOEIC',
        severity: 'INFO',
        description: 'Câu hỏi nên theo văn phong công sở, kinh doanh quốc tế như đề thi TOEIC.',
        howTo: 'Tham khảo bối cảnh email, họp, thông báo, quảng cáo trong đề thi thật.',
      },
    ],
  },
]

function normalizeSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim()
}

/**
 * Lọc quy tắc theo từ khóa tìm kiếm (hỗ trợ mã như `STR-07`, `P5-01` hoặc từ khóa tiếng Việt/Anh có hoặc không dấu).
 * Khi có `query`, trả về danh sách các section còn quy tắc khớp cùng `totalMatches`.
 */
export function filterCourseRules(query = '') {
  const rawQuery = String(query || '').trim()
  if (!rawQuery) {
    const totalMatches = COURSE_RULE_SECTIONS.reduce((sum, s) => sum + s.rules.length, 0)
    return {
      isSearching: false,
      query: '',
      totalMatches,
      sections: COURSE_RULE_SECTIONS,
    }
  }

  const qLower = rawQuery.toLowerCase()
  const qNorm = normalizeSearchText(rawQuery)
  const qCompact = qNorm.replace(/[^a-z0-9]/g, '')

  const sections = []
  let totalMatches = 0

  for (const section of COURSE_RULE_SECTIONS) {
    const secText = `${section.title} ${section.subtitle}`
    const secMatches = section.rules.filter((rule) => {
      const severityLabel = RULE_SEVERITY_META[rule.severity]?.label || ''
      const rawHaystack = `${rule.code} ${rule.title} ${severityLabel} ${rule.description} ${rule.howTo} ${secText}`.toLowerCase()
      if (rawHaystack.includes(qLower)) return true

      const normHaystack = normalizeSearchText(rawHaystack)
      if (qNorm && normHaystack.includes(qNorm)) return true

      const normCodeCompact = normalizeSearchText(rule.code).replace(/[^a-z0-9]/g, '')
      if (qCompact && normCodeCompact.includes(qCompact)) return true

      return false
    })

    if (secMatches.length > 0) {
      totalMatches += secMatches.length
      sections.push({
        ...section,
        rules: secMatches,
      })
    }
  }

  return {
    isSearching: true,
    query: rawQuery,
    totalMatches,
    sections,
  }
}
