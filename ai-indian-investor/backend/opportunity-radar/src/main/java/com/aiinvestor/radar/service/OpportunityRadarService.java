package com.aiinvestor.radar.service;

import com.aiinvestor.common.kafka.KafkaTopics;
import com.aiinvestor.radar.dto.FilingEventDTO;
import com.aiinvestor.radar.dto.SignalDTO;
import com.aiinvestor.radar.entity.FilingEvent;
import com.aiinvestor.radar.repository.FilingEventRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.anthropic.AnthropicChatModel;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Opportunity Radar — not a summarizer, a signal finder.
 *
 * Monitors:
 *  - NSE corporate filings (results, board meetings, bulk deals)
 *  - SEBI bulk/block deal data
 *  - Insider trades (SAST regulations)
 *  - Quarterly result surprises vs estimates
 *  - Management commentary sentiment shifts
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class OpportunityRadarService {

    private final FilingEventRepository filingEventRepository;
    private final FilingFetcherService filingFetcher;
    private final AiSignalAnalyzer aiSignalAnalyzer;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final AlertDispatchService alertDispatcher;

    /**
     * Scheduled scan — runs every 30 minutes during market hours (IST).
     * Picks up unprocessed filing events and runs AI signal analysis.
     */
    @Scheduled(cron = "0 */30 9-16 * * MON-FRI", zone = "Asia/Kolkata")
    public void runRadarScan() {
        log.info("Running Opportunity Radar scan...");

        List<FilingEvent> unprocessed = filingEventRepository
                .findByProcessedFalseOrderByFilingDateDesc();

        log.info("Found {} unprocessed filing events", unprocessed.size());

        for (FilingEvent event : unprocessed) {
            try {
                processFilingEvent(event);
            } catch (Exception e) {
                log.error("Error processing filing event {}: {}", event.getId(), e.getMessage(), e);
            }
        }
    }

    /**
     * Nightly comprehensive scan — runs after market close to catch bulk deals,
     * insider trades, and after-hours filings.
     */
    @Scheduled(cron = "0 0 16 * * MON-FRI", zone = "Asia/Kolkata")
    public void runEodScan() {
        log.info("Running EOD comprehensive Opportunity Radar scan...");

        // Fetch today's bulk/block deals
        List<FilingEvent> bulkDeals = filingFetcher.fetchBulkBlockDeals(LocalDate.now());
        filingEventRepository.saveAll(bulkDeals);

        // Fetch insider trades
        List<FilingEvent> insiderTrades = filingFetcher.fetchInsiderTrades(LocalDate.now());
        filingEventRepository.saveAll(insiderTrades);

        // Fetch quarterly results filed today
        List<FilingEvent> results = filingFetcher.fetchQuarterlyResults(LocalDate.now());
        filingEventRepository.saveAll(results);

        log.info("Saved {} new events for EOD processing",
                bulkDeals.size() + insiderTrades.size() + results.size());
    }

    public void processFilingEvent(FilingEvent event) {
        // Build context for AI analysis
        String context = buildFilingContext(event);

        // AI signal analysis
        SignalDTO signal = aiSignalAnalyzer.analyzeSignal(context, event);

        // Update event with AI signal
        event.setAiSignal(signal.getSignal());
        event.setAiRationale(signal.getRationale());
        event.setSignalScore(signal.getScore());
        event.setProcessed(true);
        filingEventRepository.save(event);

        // Publish to Kafka for alert dispatch
        if (Math.abs(signal.getScore().doubleValue()) >= 40) {
            kafkaTemplate.send(KafkaTopics.ALERT_SIGNALS,
                    event.getSymbol(),
                    buildAlertPayload(event, signal));
            log.info("Published alert signal for {} - score: {}",
                    event.getSymbol(), signal.getScore());
        }
    }

    private String buildFilingContext(FilingEvent event) {
        return String.format("""
                FILING EVENT ANALYSIS REQUEST
                ==============================
                Company: %s (%s)
                Filing Type: %s
                Date: %s
                Title: %s
                Summary: %s
                
                Please analyze this corporate filing and:
                1. Identify if this is a meaningful investment signal (not just news)
                2. Assess: earnings surprise, management action, regulatory impact, institutional activity
                3. Rate confidence in signal validity
                4. Provide specific actionable insight for an Indian retail investor
                5. Note key risks to this signal
                
                Return a JSON with: signal (STRONG_BUY/BUY/NEUTRAL/SELL/STRONG_SELL),
                score (-100 to +100), rationale (2-3 sentences), keyPoints (array),
                risks (array), timeHorizon (SHORT/MEDIUM/LONG)
                """,
                event.getCompanyName(), event.getSymbol(),
                event.getFilingType(), event.getFilingDate(),
                event.getTitle(), event.getSummary());
    }

    private Object buildAlertPayload(FilingEvent event, SignalDTO signal) {
        return new java.util.HashMap<>() {{
            put("eventId", event.getId().toString());
            put("symbol", event.getSymbol());
            put("companyName", event.getCompanyName());
            put("filingType", event.getFilingType());
            put("signal", signal.getSignal());
            put("score", signal.getScore());
            put("rationale", signal.getRationale());
            put("timestamp", java.time.Instant.now().toString());
        }};
    }
}
