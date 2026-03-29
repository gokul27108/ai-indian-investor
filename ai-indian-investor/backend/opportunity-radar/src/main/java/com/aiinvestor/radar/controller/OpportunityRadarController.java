package com.aiinvestor.radar.controller;

import com.aiinvestor.common.dto.ApiResponse;
import com.aiinvestor.radar.dto.FilingEventDTO;
import com.aiinvestor.radar.dto.SignalDTO;
import com.aiinvestor.radar.entity.FilingEvent;
import com.aiinvestor.radar.repository.FilingEventRepository;
import com.aiinvestor.radar.service.OpportunityRadarService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/radar")
@RequiredArgsConstructor
public class OpportunityRadarController {

    private final FilingEventRepository filingEventRepository;
    private final OpportunityRadarService radarService;

    /**
     * GET /api/v1/radar/signals
     * Returns latest AI-scored signals, filtered by signal strength and type.
     */
    @GetMapping("/signals")
    public ResponseEntity<ApiResponse<Page<FilingEvent>>> getSignals(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) FilingEvent.AiSignal signal,
            @RequestParam(required = false) FilingEvent.FilingType type,
            @RequestParam(required = false) String symbol,
            @RequestParam(defaultValue = "40") double minScore) {

        PageRequest pageable = PageRequest.of(page, size,
            Sort.by("filingDate").descending());

        Page<FilingEvent> events;

        if (symbol != null && !symbol.isBlank()) {
            events = filingEventRepository.findBySymbolIgnoreCaseAndProcessedTrue(
                symbol.toUpperCase(), pageable);
        } else if (signal != null) {
            events = filingEventRepository.findByAiSignalAndProcessedTrue(signal, pageable);
        } else {
            // Default: only strong signals (score >= minScore or <= -minScore)
            events = filingEventRepository.findByProcessedTrueAndSignalScoreAbsolute(
                minScore, pageable);
        }

        return ResponseEntity.ok(ApiResponse.ok(events));
    }

    /**
     * GET /api/v1/radar/signals/today
     * Returns all signals generated today — curated daily digest.
     */
    @GetMapping("/signals/today")
    public ResponseEntity<ApiResponse<List<FilingEvent>>> getTodaySignals() {
        List<FilingEvent> events = filingEventRepository
            .findTodaySignals(LocalDate.now().atStartOfDay());
        return ResponseEntity.ok(ApiResponse.ok(events));
    }

    /**
     * GET /api/v1/radar/bulk-deals
     * Returns bulk/block deals for a date range.
     */
    @GetMapping("/bulk-deals")
    public ResponseEntity<ApiResponse<List<FilingEvent>>> getBulkDeals(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {

        List<FilingEvent> deals = filingEventRepository.findBulkBlockDeals(
            from.atStartOfDay(), to.plusDays(1).atStartOfDay());
        return ResponseEntity.ok(ApiResponse.ok(deals));
    }

    /**
     * GET /api/v1/radar/insider-trades
     * Returns SAST insider trade disclosures.
     */
    @GetMapping("/insider-trades")
    public ResponseEntity<ApiResponse<List<FilingEvent>>> getInsiderTrades(
            @RequestParam(defaultValue = "30") int days) {

        LocalDate from = LocalDate.now().minusDays(days);
        List<FilingEvent> trades = filingEventRepository.findInsiderTrades(
            from.atStartOfDay());
        return ResponseEntity.ok(ApiResponse.ok(trades));
    }

    /**
     * POST /api/v1/radar/scan/trigger
     * Admin endpoint to trigger manual scan.
     */
    @PostMapping("/scan/trigger")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<String>> triggerScan() {
        radarService.runRadarScan();
        return ResponseEntity.ok(ApiResponse.ok("Scan triggered successfully"));
    }

    /**
     * GET /api/v1/radar/watchlist-alerts
     * Returns signals for the authenticated user's watchlist.
     */
    @GetMapping("/watchlist-alerts")
    public ResponseEntity<ApiResponse<List<FilingEvent>>> getWatchlistAlerts(
            @RequestParam List<String> symbols,
            @RequestParam(defaultValue = "7") int days) {

        LocalDate from = LocalDate.now().minusDays(days);
        List<FilingEvent> events = filingEventRepository
            .findBySymbolInAndProcessedTrueAndFilingDateAfter(
                symbols.stream().map(String::toUpperCase).toList(),
                from.atStartOfDay());
        return ResponseEntity.ok(ApiResponse.ok(events));
    }
}
