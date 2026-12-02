package com.elearning.emotion.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.math.BigDecimal;
import java.util.List;

/**
 * Tham số điều phối quy trình xử lý điểm nghẽn bài giảng, đo lại và xử phạt theo bậc thang.
 */
@Configuration
@ConfigurationProperties(prefix = "app.emotion.penalty")
@Data
public class PenaltyProperties {
    /** GĐ 5: Chế độ chạy thử (Shadow Mode) - mặc định tắt (false) để thực thi chế tài thật; bật true khi chạy thử nghiệm. */
    private boolean shadowMode = false;

    /** Số lượng học viên khác nhau tối thiểu để mở ticket có hạn chót và dùng để đo lại sau sửa. */
    private int minStudents = 10;

    /** Hạn xử lý mặc định tính từ thời điểm kiểm duyệt viên xác nhận ticket (ngày). */
    private int deadlineDays = 90;

    /** Thời gian ân hạn sau khi quá hạn 90 ngày trước khi áp dụng phạt tiền mức 2 (ngày). */
    private int graceDays = 7;

    /** Ngưỡng hoàn thành sớm để gắn huy hiệu "Phản hồi nhanh" (ngày). */
    private int fastResponseDays = 30;

    /** Các mốc ngày nhắc nhở từ khi kiểm duyệt viên xác nhận. */
    private List<Integer> reminderDays = List.of(30, 60, 80, 87);

    /** Đạt khi tỉ lệ bối rối mới dưới 0.30. */
    private double reverifyMaxConfusedRatio = 0.30;

    /** Hoặc đạt khi tỉ lệ bối rối mới giảm ít nhất 50% so với ban đầu. */
    private double reverifyMinReductionRatio = 0.50;

    /** Phần trăm trừ trên tổng escrow HOLDING của khóa học khi quá hạn cấp 2. */
    private BigDecimal escrowDeductionPercent = BigDecimal.TEN;

    /** Phiên bản điều khoản chất lượng & chế tài giảng viên cần đồng ý trước. */
    private String termsVersion = "v1";
}
