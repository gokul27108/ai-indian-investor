package com.aiinvestor.radar.service;

import com.aiinvestor.radar.entity.FilingEvent;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

/**
 * Fetches live corporate data from NSE, BSE, SEBI APIs and financial data providers.
 *
 * NSE endpoints used:
 *   /api/corporates-announcements     - Company announcements
 *   /api/corporate-actions            - Dividends, bonuses, splits
 *   /api/bulk-deals                   - Bulk deal data
 *   /api/block-deals                  - Block deal data
 *   /api/price-volume-and-deliverable-positions-for-equity - Delivery data
 *
 * SEBI endpoints:
 *   SAST disclosures (insider trading)
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class FilingFetcherService {

    @Value("${app.market-data.nse-api-url}")
    private String nseApiUrl;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    private static final DateTimeFormatter NSE_DATE_FORMAT =
        DateTimeFormatter.ofPattern("dd-MMM-yyyy");

    /**
     * Fetch bulk and block deals from NSE for a given date.
     * Bulk deal = trade > 0.5% of total equity in a single transaction.
     * Block deal = large trade executed via block window (8:45–9:00 AM).
     */
    public List<FilingEvent> fetchBulkBlockDeals(LocalDate date) {
        List<FilingEvent> events = new ArrayList<>();
        String formattedDate = date.format(NSE_DATE_FORMAT);

        try {
            // Bulk deals
            String bulkUrl = nseApiUrl + "/bulk-deals?from=" + formattedDate + "&to=" + formattedDate;
            ResponseEntity<String> response = restTemplate.exchange(
                bulkUrl, HttpMethod.GET, buildNseRequest(), String.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode data = objectMapper.readTree(response.getBody());
                JsonNode deals = data.path("data");
                if (deals.isArray()) {
                    for (JsonNode deal : deals) {
                        events.add(parseBulkDeal(deal, FilingEvent.FilingType.BULK_DEAL));
                    }
                }
            }

            // Block deals
            String blockUrl = nseApiUrl + "/block-deals?from=" + formattedDate + "&to=" + formattedDate;
            ResponseEntity<String> blockResponse = restTemplate.exchange(
                blockUrl, HttpMethod.GET, buildNseRequest(), String.class);

            if (blockResponse.getStatusCode().is2xxSuccessful() && blockResponse.getBody() != null) {
                JsonNode data = objectMapper.readTree(blockResponse.getBody());
                JsonNode deals = data.path("data");
                if (deals.isArray()) {
                    for (JsonNode deal : deals) {
                        events.add(parseBulkDeal(deal, FilingEvent.FilingType.BLOCK_DEAL));
                    }
                }
            }

        } catch (Exception e) {
            log.error("Failed to fetch bulk/block deals for {}: {}", date, e.getMessage());
        }

        log.info("Fetched {} bulk/block deals for {}", events.size(), date);
        return events;
    }

    /**
     * Fetch insider trades (SAST disclosures) from NSE.
     * Promoter buying > 2% is a strong signal.
     */
    public List<FilingEvent> fetchInsiderTrades(LocalDate date) {
        List<FilingEvent> events = new ArrayList<>();
        String formattedDate = date.format(NSE_DATE_FORMAT);

        try {
            String url = nseApiUrl + "/corporate-actions?index=equities&from="
                + formattedDate + "&to=" + formattedDate;
            ResponseEntity<String> response = restTemplate.exchange(
                url, HttpMethod.GET, buildNseRequest(), String.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode data = objectMapper.readTree(response.getBody());
                if (data.isArray()) {
                    for (JsonNode trade : data) {
                        if (isInsiderTrade(trade)) {
                            events.add(parseInsiderTrade(trade));
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.error("Failed to fetch insider trades for {}: {}", date, e.getMessage());
        }

        return events;
    }

    /**
     * Fetch quarterly results filed on the given date.
     */
    public List<FilingEvent> fetchQuarterlyResults(LocalDate date) {
        List<FilingEvent> events = new ArrayList<>();
        String formattedDate = date.format(NSE_DATE_FORMAT);

        try {
            String url = nseApiUrl + "/corporates-announcements?index=equities&from="
                + formattedDate + "&to=" + formattedDate;
            ResponseEntity<String> response = restTemplate.exchange(
                url, HttpMethod.GET, buildNseRequest(), String.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode root = objectMapper.readTree(response.getBody());
                JsonNode announcements = root.path("data");
                if (announcements.isArray()) {
                    for (JsonNode ann : announcements) {
                        String subject = ann.path("subject").asText("");
                        if (isQuarterlyResult(subject)) {
                            events.add(parseAnnouncement(ann,
                                FilingEvent.FilingType.QUARTERLY_RESULT));
                        } else if (isBoardMeeting(subject)) {
                            events.add(parseAnnouncement(ann,
                                FilingEvent.FilingType.BOARD_MEETING));
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.error("Failed to fetch quarterly results for {}: {}", date, e.getMessage());
        }

        return events;
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private HttpEntity<Void> buildNseRequest() {
        HttpHeaders headers = new HttpHeaders();
        // NSE requires these headers to avoid 403
        headers.set("User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36");
        headers.set("Accept", "application/json, text/plain, */*");
        headers.set("Accept-Language", "en-US,en;q=0.9");
        headers.set("Referer", "https://www.nseindia.com/");
        headers.set("Connection", "keep-alive");
        return new HttpEntity<>(headers);
    }

    private FilingEvent parseBulkDeal(JsonNode deal, FilingEvent.FilingType type) {
        String symbol = deal.path("symbol").asText();
        String clientName = deal.path("clientName").asText();
        String transactionType = deal.path("buyOrSell").asText();
        double quantity = deal.path("quantity").asDouble();
        double price = deal.path("tradePrice").asDouble();
        double tradeValue = quantity * price / 1_00_00_000; // in crores

        String title = String.format("%s %s by %s - ₹%.1f Cr",
            transactionType.equalsIgnoreCase("BUY") ? "Bought" : "Sold",
            symbol, clientName, tradeValue);

        String summary = String.format(
            "%s executed a %s deal in %s: %s shares at ₹%.2f (Total: ₹%.2f Cr). " +
            "This represents a significant institutional %s.",
            clientName, type == FilingEvent.FilingType.BULK_DEAL ? "bulk" : "block",
            symbol, formatNumber((long) quantity), price, tradeValue,
            transactionType.equalsIgnoreCase("BUY") ? "accumulation" : "distribution"
        );

        return FilingEvent.builder()
            .symbol(symbol)
            .companyName(deal.path("companyName").asText(symbol))
            .filingType(type)
            .filingDate(LocalDateTime.now())
            .title(title)
            .summary(summary)
            .processed(false)
            .build();
    }

    private FilingEvent parseInsiderTrade(JsonNode trade) {
        return FilingEvent.builder()
            .symbol(trade.path("symbol").asText())
            .companyName(trade.path("companyName").asText())
            .filingType(FilingEvent.FilingType.INSIDER_TRADE)
            .filingDate(LocalDateTime.now())
            .title(trade.path("subject").asText())
            .summary(buildInsiderSummary(trade))
            .processed(false)
            .build();
    }

    private FilingEvent parseAnnouncement(JsonNode ann, FilingEvent.FilingType type) {
        return FilingEvent.builder()
            .symbol(ann.path("symbol").asText())
            .companyName(ann.path("companyName").asText())
            .filingType(type)
            .filingDate(LocalDateTime.now())
            .title(ann.path("subject").asText())
            .summary(ann.path("desc").asText(""))
            .sourceUrl(ann.path("attachment").asText(null))
            .processed(false)
            .build();
    }

    private String buildInsiderSummary(JsonNode trade) {
        return String.format("Insider trade disclosure: %s - %s",
            trade.path("subject").asText(),
            trade.path("desc").asText("See filing for details"));
    }

    private boolean isInsiderTrade(JsonNode trade) {
        String subject = trade.path("subject").asText("").toLowerCase();
        return subject.contains("sast") || subject.contains("insider")
            || subject.contains("promoter shareholding");
    }

    private boolean isQuarterlyResult(String subject) {
        String lower = subject.toLowerCase();
        return lower.contains("financial result") || lower.contains("quarterly result")
            || lower.contains("q1") || lower.contains("q2")
            || lower.contains("q3") || lower.contains("q4");
    }

    private boolean isBoardMeeting(String subject) {
        return subject.toLowerCase().contains("board meeting");
    }

    private String formatNumber(long n) {
        if (n >= 1_00_00_000) return String.format("%.2f Cr", n / 1_00_00_000.0);
        if (n >= 1_00_000) return String.format("%.2f L", n / 1_00_000.0);
        return String.format("%,d", n);
    }
}
