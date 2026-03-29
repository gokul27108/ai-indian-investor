package com.aiinvestor.video.service;

import com.aiinvestor.common.kafka.KafkaTopics;
import com.aiinvestor.video.dto.VideoJobRequest;
import com.aiinvestor.video.entity.VideoJob;
import com.aiinvestor.video.repository.VideoJobRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.UUID;

/**
 * Video Engine Service
 *
 * Auto-generates short market update videos (30-90 seconds) from real-time data.
 * Pipeline:
 *   1. AI generates video script and data narrative
 *   2. Canvas rendering generates chart frames (Node.js/Java Canvas)
 *   3. FFmpeg assembles frames + audio into MP4
 *   4. Video uploaded to S3/MinIO
 *   5. WebSocket notification to frontend
 *
 * Video types:
 *   - MARKET_WRAP: Daily market summary with index performance
 *   - SECTOR_ROTATION: Heat map of sector flows
 *   - FII_DII_FLOW: Institutional money flow visualization
 *   - IPO_TRACKER: Upcoming and ongoing IPO status
 *   - RACE_CHART: Bar chart race of Nifty 50 performance
 *   - PORTFOLIO_REVIEW: Personalized portfolio video
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class VideoEngineService {

    private final VideoJobRepository videoJobRepository;
    private final ScriptGeneratorService scriptGenerator;
    private final FrameRendererService frameRenderer;
    private final FfmpegService ffmpegService;
    private final S3UploaderService s3Uploader;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final MarketDataAggregator marketDataAggregator;
    private final ObjectMapper objectMapper;

    @Value("${app.video.output-dir}")
    private String outputDir;

    /**
     * Scheduled: Daily Market Wrap — generated at 4:15 PM IST every market day.
     */
    @Scheduled(cron = "0 15 16 * * MON-FRI", zone = "Asia/Kolkata")
    public void generateDailyMarketWrap() {
        log.info("Starting daily market wrap video generation...");
        submitVideoJob(VideoJobRequest.builder()
            .videoType(VideoJob.VideoType.MARKET_WRAP)
            .triggeredBy(VideoJob.TriggerType.SCHEDULE)
            .build());
    }

    /**
     * Scheduled: FII/DII Flow — generated after provisional data release at 5 PM IST.
     */
    @Scheduled(cron = "0 0 17 * * MON-FRI", zone = "Asia/Kolkata")
    public void generateFiiDiiFlow() {
        submitVideoJob(VideoJobRequest.builder()
            .videoType(VideoJob.VideoType.FII_DII_FLOW)
            .triggeredBy(VideoJob.TriggerType.SCHEDULE)
            .build());
    }

    /**
     * Submit a video job to the processing queue.
     */
    public VideoJob submitVideoJob(VideoJobRequest request) {
        VideoJob job = VideoJob.builder()
            .videoType(request.getVideoType())
            .status(VideoJob.Status.QUEUED)
            .triggeredBy(request.getTriggeredBy())
            .build();
        job = videoJobRepository.save(job);

        // Publish to Kafka for async processing
        kafkaTemplate.send(KafkaTopics.VIDEO_JOBS, job.getId().toString(),
            Map.of("jobId", job.getId().toString(), "videoType", request.getVideoType().name()));

        log.info("Video job {} queued: {}", job.getId(), request.getVideoType());
        return job;
    }

    /**
     * Kafka consumer — processes video generation jobs asynchronously.
     */
    @KafkaListener(topics = KafkaTopics.VIDEO_JOBS, groupId = "video-engine")
    public void processVideoJob(Map<String, String> payload) {
        UUID jobId = UUID.fromString(payload.get("jobId"));
        VideoJob.VideoType videoType = VideoJob.VideoType.valueOf(payload.get("videoType"));

        VideoJob job = videoJobRepository.findById(jobId)
            .orElseThrow(() -> new IllegalArgumentException("Job not found: " + jobId));

        try {
            job.setStatus(VideoJob.Status.PROCESSING);
            videoJobRepository.save(job);

            // Step 1: Aggregate market data for the video
            Map<String, Object> marketData = marketDataAggregator.aggregateForVideo(videoType);
            job.setDataSnapshot(objectMapper.writeValueAsString(marketData));

            // Step 2: Generate AI script
            String script = scriptGenerator.generateScript(videoType, marketData);
            job.setScript(script);
            videoJobRepository.save(job);

            // Step 3: Render frames based on video type
            String framesDir = outputDir + "/" + jobId + "/frames";
            int frameCount = renderFrames(videoType, marketData, framesDir);
            log.info("Rendered {} frames for job {}", frameCount, jobId);

            // Step 4: Assemble video with FFmpeg
            String outputPath = outputDir + "/" + jobId + "/output.mp4";
            int durationSeconds = ffmpegService.assembleVideo(framesDir, script, outputPath);
            job.setDurationSeconds(durationSeconds);

            // Step 5: Upload to S3
            String videoUrl = s3Uploader.upload(outputPath, "videos/" + jobId + ".mp4");
            job.setOutputUrl(videoUrl);
            job.setStatus(VideoJob.Status.COMPLETED);
            videoJobRepository.save(job);

            // Step 6: Notify via Kafka
            kafkaTemplate.send(KafkaTopics.VIDEO_COMPLETED, jobId.toString(),
                Map.of(
                    "jobId", jobId.toString(),
                    "videoType", videoType.name(),
                    "url", videoUrl,
                    "durationSeconds", durationSeconds,
                    "title", job.getTitle()
                ));

            log.info("Video job {} completed: {}", jobId, videoUrl);

        } catch (Exception e) {
            log.error("Video job {} failed: {}", jobId, e.getMessage(), e);
            job.setStatus(VideoJob.Status.FAILED);
            job.setErrorMessage(e.getMessage());
            videoJobRepository.save(job);
        }
    }

    private int renderFrames(VideoJob.VideoType type, Map<String, Object> data, String dir)
            throws Exception {
        return switch (type) {
            case MARKET_WRAP -> frameRenderer.renderMarketWrap(data, dir);
            case SECTOR_ROTATION -> frameRenderer.renderSectorRotation(data, dir);
            case FII_DII_FLOW -> frameRenderer.renderFiiDiiFlow(data, dir);
            case IPO_TRACKER -> frameRenderer.renderIpoTracker(data, dir);
            case RACE_CHART -> frameRenderer.renderRaceChart(data, dir);
            case PORTFOLIO_REVIEW -> frameRenderer.renderPortfolioReview(data, dir);
        };
    }
}
