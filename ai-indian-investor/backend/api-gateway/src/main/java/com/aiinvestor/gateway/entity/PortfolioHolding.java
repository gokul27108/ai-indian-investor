package com.aiinvestor.gateway.entity;

import com.aiinvestor.common.entity.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "portfolio_holdings", indexes = {
        @Index(name = "idx_holdings_symbol", columnList = "symbol")
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PortfolioHolding extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    private Portfolio portfolio;

    @Column(nullable = false, length = 20)
    private String symbol;   // NSE symbol e.g. RELIANCE, TCS

    @Column(name = "company_name")
    private String companyName;

    @Column(nullable = false)
    private Integer quantity;

    @Column(name = "avg_buy_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal avgBuyPrice;

    @Column(name = "current_price", precision = 12, scale = 2)
    private BigDecimal currentPrice;

    @Column(name = "buy_date")
    private LocalDate buyDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "instrument_type", nullable = false)
    private InstrumentType instrumentType;

    public enum InstrumentType {
        EQUITY, MUTUAL_FUND, ETF, FUTURES, OPTIONS
    }

    public BigDecimal getPnl() {
        if (currentPrice == null) return BigDecimal.ZERO;
        return currentPrice.subtract(avgBuyPrice)
                .multiply(BigDecimal.valueOf(quantity));
    }

    public BigDecimal getPnlPercent() {
        if (avgBuyPrice.compareTo(BigDecimal.ZERO) == 0) return BigDecimal.ZERO;
        return getPnl().divide(
                avgBuyPrice.multiply(BigDecimal.valueOf(quantity)), 4,
                java.math.RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100));
    }
}
