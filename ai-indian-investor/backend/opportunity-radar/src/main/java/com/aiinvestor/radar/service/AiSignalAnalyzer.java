package com.aiinvestor.radar.service;

import com.aiinvestor.radar.dto.SignalDTO;
import com.aiinvestor.radar.entity.FilingEvent;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class AiSignalAnalyzer {

    @Value("${app.ai.anthropic-api-key}")
    private String anthropicApiKey;

    @Value("${app.ai.model:claude-opus-4-5}")
    private String model;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    private static final String ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";

    /**
     * Calls Claude to analyze a filing event and return a structured investment signal.
     * Returns NEUTRAL with score=0 on any AI failure to prevent false signals.
     */
    public SignalDTO analyzeSignal(String prompt, FilingEvent event) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("x-api-key", anthropicApiKey);
            headers.set("anthropic-version", "2023-06-01");

            Map<String, Object> body = Map.of(
                "model", model,
                "max_tokens", 1024,
                "system", buildSystemPrompt(),
                "messages", List.of(
                    Map.of("role", "user", "content", prompt)
                )
            );

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);
            ResponseEntity<String> response = restTemplate.postForEntity(
                ANTHROPIC_URL, entity, String.class);

            return parseSignalResponse(response.getBody());

        } catch (Exception e) {
            log.error("AI signal analysis failed for {}: {}", event.getSymbol(), e.getMessage());
            return SignalDTO.neutral("AI analysis unavailable");
        }
    }

    private String buildSystemPrompt() {
        return """
            You are an expert Indian stock market analyst with deep knowledge of NSE/BSE listed companies,
            SEBI regulations, and Indian corporate governance.
            
            Your role is to analyze corporate filings and identify actionable investment signals —
            NOT to summarize news, but to find opportunities that most retail investors will miss.
            
            Focus on:
            - Earnings surprises vs street estimates
            - Promoter/insider buying or selling patterns
            - Institutional accumulation via bulk/block deals
            - Management guidance changes (positive or negative)
            - Regulatory catalysts or risks
            - Sector tailwinds/headwinds context
            
            CRITICAL: Only flag HIGH signals when there is genuine, non-obvious alpha.
            A routine quarterly result is NOT a signal. A 40% earnings beat with management
            guidance upgrade IS a signal.
            
            Always respond with valid JSON only. No preamble, no markdown.
            
            JSON schema:
            {
              "signal": "STRONG_BUY|BUY|NEUTRAL|SELL|STRONG_SELL",
              "score": <integer -100 to 100>,
              "rationale": "<2-3 sentence plain English explanation for retail investor>",
              "keyPoints": ["<point 1>", "<point 2>"],
              "risks": ["<risk 1>", "<risk 2>"],
              "timeHorizon": "SHORT|MEDIUM|LONG",
              "confidence": <integer 0-100>
            }
            """;
    }

    private SignalDTO parseSignalResponse(String responseBody) throws Exception {
        JsonNode root = objectMapper.readTree(responseBody);
        String content = root.path("content").get(0).path("text").asText();

        // Strip any accidental markdown fences
        content = content.replaceAll("```json|```", "").trim();
        JsonNode signal = objectMapper.readTree(content);

        List<String> keyPoints = new ArrayList<>();
        List<String> risks = new ArrayList<>();

        signal.path("keyPoints").forEach(n -> keyPoints.add(n.asText()));
        signal.path("risks").forEach(n -> risks.add(n.asText()));

        return SignalDTO.builder()
            .signal(FilingEvent.AiSignal.valueOf(signal.path("signal").asText("NEUTRAL")))
            .score(BigDecimal.valueOf(signal.path("score").asInt(0)))
            .rationale(signal.path("rationale").asText())
            .keyPoints(keyPoints)
            .risks(risks)
            .timeHorizon(signal.path("timeHorizon").asText("MEDIUM"))
            .confidence(signal.path("confidence").asInt(50))
            .build();
    }
}
