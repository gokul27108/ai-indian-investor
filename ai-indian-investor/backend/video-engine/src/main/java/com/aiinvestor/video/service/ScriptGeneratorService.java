package com.aiinvestor.video.service;

import com.aiinvestor.video.entity.VideoJob;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

/**
 * AI-powered video script generator.
 * Produces broadcast-quality scripts for 30-90 second market videos.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ScriptGeneratorService {

    @Value("${app.ai.anthropic-api-key}")
    private String anthropicApiKey;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    public String generateScript(VideoJob.VideoType videoType, Map<String, Object> marketData) {
        String prompt = buildPrompt(videoType, marketData);

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("x-api-key", anthropicApiKey);
            headers.set("anthropic-version", "2023-06-01");

            Map<String, Object> body = Map.of(
                "model", "claude-opus-4-5",
                "max_tokens", 1500,
                "system", buildScriptSystemPrompt(videoType),
                "messages", List.of(Map.of("role", "user", "content", prompt))
            );

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);
            ResponseEntity<String> response = restTemplate.postForEntity(
                "https://api.anthropic.com/v1/messages", entity, String.class);

            var root = objectMapper.readTree(response.getBody());
            return root.path("content").get(0).path("text").asText();

        } catch (Exception e) {
            log.error("Script generation failed for {}: {}", videoType, e.getMessage());
            return generateFallbackScript(videoType, marketData);
        }
    }

    private String buildScriptSystemPrompt(VideoJob.VideoType videoType) {
        return """
            You are a professional financial news anchor scriptwriter for an Indian market
            video channel. Write in a confident, energetic, yet professional tone — like
            CNBC TV18 or ET Now anchors.
            
            Script rules:
            1. Duration: exactly 45-60 seconds when read at 140 words per minute
            2. Start with a strong hook (the most interesting data point)
            3. Use simple language — no jargon without explanation
            4. Quantify everything: percentages, rupee values, crore
            5. End with a forward-looking statement or key level to watch
            6. No filler words: "basically", "so", "um", "you know"
            7. Use pauses strategically: mark with [PAUSE]
            8. Mark emphasis words with *asterisks*
            9. Numbers in words when spoken: "fifteen percent", "two lakh crore"
            
            FORMAT: Output only the spoken script. No stage directions except [PAUSE].
            """;
    }

    private String buildPrompt(VideoJob.VideoType videoType, Map<String, Object> data) {
        return switch (videoType) {
            case MARKET_WRAP -> String.format("""
                Generate a daily market wrap script using this data:
                
                INDICES:
                - Nifty 50: %s (Change: %s%%)
                - Sensex: %s (Change: %s%%)
                - Nifty Bank: %s (Change: %s%%)
                - India VIX: %s
                
                TOP GAINERS: %s
                TOP LOSERS: %s
                MARKET BREADTH: Advances %s | Declines %s
                MARKET CAP: ₹%s Lakh Crore
                """,
                data.get("nifty50"), data.get("nifty50Change"),
                data.get("sensex"), data.get("sensexChange"),
                data.get("niftyBank"), data.get("niftyBankChange"),
                data.get("indiaVix"),
                data.get("topGainers"), data.get("topLosers"),
                data.get("advances"), data.get("declines"),
                data.get("marketCap"));

            case FII_DII_FLOW -> String.format("""
                Generate an FII/DII fund flow script using this data:
                
                FII Activity:
                - Cash Market: ₹%s Crore (%s)
                - Futures: ₹%s Crore
                - Net Position: %s
                
                DII Activity:
                - Cash Market: ₹%s Crore (%s)
                - Cumulative Month: ₹%s Crore
                
                Key Trend: %s
                """,
                data.get("fiiCash"), data.get("fiiCashType"),
                data.get("fiiFutures"), data.get("fiiNet"),
                data.get("diiCash"), data.get("diiCashType"),
                data.get("diiMonthly"), data.get("flowTrend"));

            case IPO_TRACKER -> String.format("""
                Generate an IPO tracker script using this data:
                
                OPEN IPOs: %s
                UPCOMING IPOs: %s
                RECENTLY LISTED: %s
                HOT PICKS: %s
                """,
                data.get("openIpos"), data.get("upcomingIpos"),
                data.get("recentlyListed"), data.get("hotPicks"));

            case SECTOR_ROTATION -> String.format("""
                Generate a sector rotation video script using this data:
                
                TODAY'S SECTOR PERFORMANCE:
                %s
                
                MONEY MOVING INTO: %s
                MONEY MOVING OUT OF: %s
                KEY THEME: %s
                """,
                data.get("sectorData"),
                data.get("inflowSectors"), data.get("outflowSectors"),
                data.get("keyTheme"));

            default -> "Generate a 45-second market update using the available data: " + data;
        };
    }

    private String generateFallbackScript(VideoJob.VideoType type, Map<String, Object> data) {
        return switch (type) {
            case MARKET_WRAP -> String.format(
                "Indian markets %s today with the Nifty 50 at %s, " +
                "posting a change of %s percent. [PAUSE] " +
                "Broader markets showed %s breadth with %s advances against %s declines. " +
                "Watch key levels for tomorrow's session.",
                data.getOrDefault("nifty50Change", "0").toString().startsWith("-") ?
                    "declined" : "rose",
                data.getOrDefault("nifty50", "N/A"),
                data.getOrDefault("nifty50Change", "0"),
                "mixed",
                data.getOrDefault("advances", "N/A"),
                data.getOrDefault("declines", "N/A"));
            default -> "Market update for " + type.name().replace("_", " ").toLowerCase() +
                ". Please check the ET Markets app for detailed data.";
        };
    }
}
