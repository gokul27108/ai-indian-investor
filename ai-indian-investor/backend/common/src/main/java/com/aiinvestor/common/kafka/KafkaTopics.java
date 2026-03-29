package com.aiinvestor.common.kafka;

public final class KafkaTopics {

    private KafkaTopics() {}

    // Market data streaming
    public static final String MARKET_DATA         = "market-data";
    public static final String MARKET_DATA_EOD     = "market-data-eod";

    // Filing events from NSE/BSE/SEBI
    public static final String FILING_EVENTS       = "filing-events";
    public static final String BULK_BLOCK_DEALS    = "bulk-block-deals";
    public static final String INSIDER_TRADES      = "insider-trades";
    public static final String QUARTERLY_RESULTS   = "quarterly-results";

    // AI generated signals
    public static final String ALERT_SIGNALS       = "alert-signals";
    public static final String CHART_SIGNALS       = "chart-signals";
    public static final String PATTERN_DETECTED    = "pattern-detected";

    // Video generation jobs
    public static final String VIDEO_JOBS          = "video-jobs";
    public static final String VIDEO_COMPLETED     = "video-completed";

    // Portfolio events
    public static final String PORTFOLIO_EVENTS    = "portfolio-events";

    // Chat/AI events
    public static final String CHAT_EVENTS         = "chat-events";
}
