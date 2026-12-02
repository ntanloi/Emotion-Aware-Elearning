package com.elearning.emotion.repository;

import com.elearning.emotion.entity.PlatformQualityFundEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.math.BigDecimal;
import java.util.List;

public interface PlatformQualityFundEntryRepository extends JpaRepository<PlatformQualityFundEntry, String> {

    List<PlatformQualityFundEntry> findAllByOrderByCreatedAtDesc();

    boolean existsByTicketIdAndShadowModeFalse(String ticketId);

    @Query("SELECT COALESCE(SUM(e.amount), 0) FROM PlatformQualityFundEntry e WHERE e.shadowMode = false")
    BigDecimal sumRealFundTotal();

    @Query("SELECT COALESCE(SUM(e.amount), 0) FROM PlatformQualityFundEntry e WHERE e.shadowMode = true")
    BigDecimal sumShadowFundTotal();
}
