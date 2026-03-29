package com.aiinvestor.chart.controller;

import com.aiinvestor.common.dto.ApiResponse;
import com.aiinvestor.chart.dto.OhlcvData;
import com.aiinvestor.chart.dto.PatternResult;
import com.aiinvestor.chart.entity.ChartPattern;
import com.aiinvestor.chart.repository.ChartPatternRepository;
import com.aiinvestor.chart.service.ChartPatternDetector;
import com.aiinvestor.chart.service.MarketDataService;
import com.aiinvestor.chart.service.BacktestService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/charts")
@RequiredArgsConstructor
public class ChartIntelligenceController {

    private final ChartPatternDetector patternDetector;
    private final ChartPatternRepository patternRepository;
    private final MarketDataService marketDataService;
    private final BacktestService backtestService;

    /**
     * GET /api/v1/charts/patterns/{symbol}
     * Runs real-time pattern detection on the given NSE symbol.
     */
    @GetMapping("/patterns/{symbol}")
    public ResponseEntity<ApiResponse<List<PatternResult>>> detectPatterns(
            @PathVariable String symbol,
            @RequestParam(defaultValue = "1Y") String timeframe) {

        List<OhlcvData> ohlcv = marketDataService.fetchOhlcv(symbol.toUpperCase(), timeframe);
        List<PatternResult> patterns = patternDetector.detectAll(ohlcv, symbol.toUpperCase());

        // Enrich with historical success rates from our back-test database
        patterns.forEach(p -> {
            double successRate = backtestService.getSuccessRate(
                symbol.toUpperCase(), p.getPatternType());
            p.setHistoricalSuccessRate(successRate);
        });

        return ResponseEntity.ok(ApiResponse.ok(patterns));
    }

    /**
     * GET /api/v1/charts/screener
     * Scan all NSE stocks for a specific pattern type.
     * Returns top results sorted by confidence.
     */
    @GetMapping("/screener")
    public ResponseEntity<ApiResponse<Page<ChartPattern>>> screenPatterns(
            @RequestParam ChartPattern.PatternType patternType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "60") double minConfidence) {

        PageRequest pageable = PageRequest.of(page, size,
            Sort.by("confidencePct").descending());
        Page<ChartPattern> patterns = patternRepository
            .findByPatternTypeAndConfidencePctGreaterThan(patternType, minConfidence, pageable);

        return ResponseEntity.ok(ApiResponse.ok(patterns));
    }

    /**
     * GET /api/v1/charts/screener/all
     * Latest patterns detected across the NSE universe in the last 24h.
     */
    @GetMapping("/screener/all")
    public ResponseEntity<ApiResponse<Page<ChartPattern>>> getAllRecentPatterns(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size,
            @RequestParam(defaultValue = "65") double minConfidence) {

        PageRequest pageable = PageRequest.of(page, size,
            Sort.by("detectedAt").descending());
        Page<ChartPattern> patterns = patternRepository
            .findRecentHighConfidencePatterns(minConfidence,
                java.time.LocalDateTime.now().minusHours(24), pageable);

        return ResponseEntity.ok(ApiResponse.ok(patterns));
    }

    /**
     * GET /api/v1/charts/{symbol}/support-resistance
     * Computes key S/R levels using pivot point method.
     */
    @GetMapping("/{symbol}/support-resistance")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getSupportResistance(
            @PathVariable String symbol) {

        Map<String, Object> levels = marketDataService.computeSupportResistance(
            symbol.toUpperCase());
        return ResponseEntity.ok(ApiResponse.ok(levels));
    }

    /**
     * GET /api/v1/charts/{symbol}/indicators
     * Returns key technical indicators: RSI, MACD, Bollinger Bands, ATR.
     */
    @GetMapping("/{symbol}/indicators")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getIndicators(
            @PathVariable String symbol) {

        List<OhlcvData> ohlcv = marketDataService.fetchOhlcv(symbol.toUpperCase(), "3M");
        Map<String, Object> indicators = marketDataService.computeIndicators(ohlcv);
        indicators.put("symbol", symbol.toUpperCase());
        return ResponseEntity.ok(ApiResponse.ok(indicators));
    }

    /**
     * GET /api/v1/charts/backtest/{symbol}/{patternType}
     * Returns historical back-test results for a pattern on a specific stock.
     */
    @GetMapping("/backtest/{symbol}/{patternType}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getBacktestResults(
            @PathVariable String symbol,
            @PathVariable ChartPattern.PatternType patternType) {

        Map<String, Object> results = backtestService.getDetailedBacktest(
            symbol.toUpperCase(), patternType);
        return ResponseEntity.ok(ApiResponse.ok(results));
    }

    /**
     * GET /api/v1/charts/ohlcv/{symbol}
     * Returns OHLCV data for charting.
     */
    @GetMapping("/ohlcv/{symbol}")
    public ResponseEntity<ApiResponse<List<OhlcvData>>> getOhlcv(
            @PathVariable String symbol,
            @RequestParam(defaultValue = "1Y") String timeframe) {

        List<OhlcvData> data = marketDataService.fetchOhlcv(symbol.toUpperCase(), timeframe);
        return ResponseEntity.ok(ApiResponse.ok(data));
    }
}
