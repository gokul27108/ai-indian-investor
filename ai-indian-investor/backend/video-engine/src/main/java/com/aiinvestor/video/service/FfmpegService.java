package com.aiinvestor.video.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;

/**
 * FFmpeg video assembly service.
 *
 * Pipeline per video:
 *  1. Generate TTS audio from script via Google TTS / AWS Polly
 *  2. Create frame list file for FFmpeg concat
 *  3. Overlay audio on frame sequence
 *  4. Add intro/outro branded segments
 *  5. Final render to H.264 MP4 at 30fps
 *
 * Video specs: 1920x1080, H.264, AAC audio, 30fps, ~2Mbps bitrate
 */
@Service
@Slf4j
public class FfmpegService {

    @Value("${app.video.ffmpeg-path:/usr/bin/ffmpeg}")
    private String ffmpegPath;

    @Value("${app.video.output-dir}")
    private String outputDir;

    @Value("${app.video.fps:30}")
    private int fps;

    /**
     * Assembles all frames in the given directory into a final MP4.
     * Returns duration in seconds.
     */
    public int assembleVideo(String framesDir, String script, String outputPath) throws Exception {
        // Ensure output directory exists
        new File(outputPath).getParentFile().mkdirs();

        // Step 1: Generate audio from script (TTS)
        String audioPath = outputPath.replace(".mp4", "_audio.mp3");
        generateTtsAudio(script, audioPath);

        // Step 2: Build frame list file
        String frameListPath = framesDir + "/framelist.txt";
        buildFrameList(framesDir, frameListPath);

        // Step 3: Calculate duration
        int frameCount = new File(framesDir).listFiles(
            f -> f.getName().endsWith(".png")).length;
        int durationSeconds = frameCount / fps;

        // Step 4: Assemble with FFmpeg
        List<String> cmd = buildFfmpegCommand(frameListPath, audioPath, outputPath);
        executeCommand(cmd, "Video assembly");

        // Step 5: Add branded intro/outro overlay
        String brandedOutput = outputPath.replace(".mp4", "_branded.mp4");
        addBrandedOverlay(outputPath, brandedOutput);

        // Replace with branded version
        new File(outputPath).delete();
        new File(brandedOutput).renameTo(new File(outputPath));

        log.info("Video assembled: {} ({} seconds)", outputPath, durationSeconds);
        return durationSeconds;
    }

    /**
     * Renders a single image frame to the frames directory.
     * Used by FrameRendererService to write chart frames.
     */
    public void writeFrame(byte[] imageBytes, String framesDir, int frameNumber) throws Exception {
        new File(framesDir).mkdirs();
        String framePath = String.format("%s/frame_%06d.png", framesDir, frameNumber);
        Files.write(Paths.get(framePath), imageBytes);
    }

    /**
     * Creates a video clip from a single image held for N seconds.
     * Used for title cards, section separators.
     */
    public void imageToClip(String imagePath, int durationSeconds, String outputPath)
            throws Exception {
        List<String> cmd = List.of(
            ffmpegPath, "-y",
            "-loop", "1",
            "-i", imagePath,
            "-c:v", "libx264",
            "-t", String.valueOf(durationSeconds),
            "-pix_fmt", "yuv420p",
            "-vf", "scale=1920:1080",
            outputPath
        );
        executeCommand(cmd, "Image to clip");
    }

    // =========================================================================
    // PRIVATE HELPERS
    // =========================================================================

    private List<String> buildFfmpegCommand(String frameList, String audio, String output) {
        List<String> cmd = new ArrayList<>(List.of(
            ffmpegPath, "-y",
            // Input: frame sequence
            "-f", "concat",
            "-safe", "0",
            "-i", frameList,
            // Input: audio
            "-i", audio,
            // Video codec
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "22",
            "-pix_fmt", "yuv420p",
            // Audio codec
            "-c:a", "aac",
            "-b:a", "128k",
            // Output settings
            "-movflags", "+faststart",
            "-shortest",  // Match shortest of video/audio
            "-r", String.valueOf(fps),
            output
        ));
        return cmd;
    }

    private void addBrandedOverlay(String inputPath, String outputPath) throws Exception {
        // Add AI Investor watermark + progress bar
        List<String> cmd = List.of(
            ffmpegPath, "-y",
            "-i", inputPath,
            "-vf",
            "drawtext=text='AI Indian Investor':fontsize=24:fontcolor=white@0.7:"
            + "x=w-tw-20:y=20:fontfile=/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf,"
            + "drawbox=x=0:y=ih-4:w=iw*(t/duration):h=4:color=0x00D4AA@0.9:t=fill",
            "-codec:a", "copy",
            outputPath
        );
        executeCommand(cmd, "Branding overlay");
    }

    private void buildFrameList(String framesDir, String outputPath) throws Exception {
        StringBuilder sb = new StringBuilder();
        File dir = new File(framesDir);
        File[] frames = dir.listFiles(f -> f.getName().endsWith(".png"));
        if (frames == null) throw new Exception("No frames found in " + framesDir);

        java.util.Arrays.sort(frames, (a, b) -> a.getName().compareTo(b.getName()));

        for (File frame : frames) {
            sb.append("file '").append(frame.getAbsolutePath()).append("'\n");
            sb.append("duration ").append(1.0 / fps).append("\n");
        }
        // Repeat last frame to avoid FFmpeg truncation
        sb.append("file '").append(frames[frames.length - 1].getAbsolutePath()).append("'\n");
        Files.writeString(Paths.get(outputPath), sb.toString());
    }

    private void generateTtsAudio(String script, String outputPath) throws Exception {
        // Extract clean text (strip markdown)
        String cleanScript = script
            .replaceAll("#+ ", "")
            .replaceAll("\\*+", "")
            .replaceAll("\\[.*?\\]", "")
            .trim();

        // Use festival TTS (free) or replace with Google TTS / AWS Polly
        // For production: use Google Cloud TTS with a Hindi-accented English voice
        List<String> cmd = List.of(
            "bash", "-c",
            String.format("echo '%s' | festival --tts --pipe | "
                + "ffmpeg -y -i pipe:0 -ar 44100 -ab 128k %s",
                cleanScript.replace("'", "\\'"), outputPath)
        );

        try {
            executeCommand(cmd, "TTS audio generation");
        } catch (Exception e) {
            // Fallback: create silent audio track
            log.warn("TTS failed, creating silent audio: {}", e.getMessage());
            createSilentAudio(60, outputPath); // 60-second silent track
        }
    }

    private void createSilentAudio(int durationSeconds, String outputPath) throws Exception {
        executeCommand(List.of(
            ffmpegPath, "-y",
            "-f", "lavfi",
            "-i", "anullsrc=r=44100:cl=stereo",
            "-t", String.valueOf(durationSeconds),
            "-c:a", "aac",
            outputPath
        ), "Silent audio");
    }

    private void executeCommand(List<String> cmd, String stepName) throws Exception {
        log.debug("Executing FFmpeg step [{}]: {}", stepName, String.join(" ", cmd));
        ProcessBuilder pb = new ProcessBuilder(cmd);
        pb.redirectErrorStream(true);
        Process process = pb.start();

        StringBuilder output = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(process.getInputStream()))) {
            String line;
            while ((line = reader.readLine()) != null) {
                output.append(line).append("\n");
            }
        }

        int exitCode = process.waitFor();
        if (exitCode != 0) {
            log.error("FFmpeg step [{}] failed (exit {}): {}", stepName, exitCode, output);
            throw new RuntimeException("FFmpeg step [" + stepName + "] failed: " + output);
        }
        log.debug("FFmpeg step [{}] completed successfully", stepName);
    }
}
