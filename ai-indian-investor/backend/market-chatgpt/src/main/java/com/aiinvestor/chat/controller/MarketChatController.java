package com.aiinvestor.chat.controller;

import com.aiinvestor.common.dto.ApiResponse;
import com.aiinvestor.chat.dto.ChatRequest;
import com.aiinvestor.chat.dto.ChatResponse;
import com.aiinvestor.chat.entity.ChatSession;
import com.aiinvestor.chat.repository.ChatMessageRepository;
import com.aiinvestor.chat.repository.ChatSessionRepository;
import com.aiinvestor.chat.service.MarketChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@RestController
@RequestMapping("/api/v1/chat")
@RequiredArgsConstructor
public class MarketChatController {

    private final MarketChatService chatService;
    private final ChatSessionRepository sessionRepository;
    private final ChatMessageRepository messageRepository;
    private final ExecutorService sseExecutor = Executors.newVirtualThreadPerTaskExecutor();

    /**
     * POST /api/v1/chat/sessions
     * Create a new chat session.
     */
    @PostMapping("/sessions")
    public ResponseEntity<ApiResponse<ChatSession>> createSession(
            @RequestParam(defaultValue = "GENERAL") ChatSession.ContextType contextType,
            @RequestParam(required = false) String symbol,
            @AuthenticationPrincipal UserDetails user) {

        ChatSession session = chatService.createSession(user.getUsername(), contextType, symbol);
        return ResponseEntity.ok(ApiResponse.ok(session, "Session created"));
    }

    /**
     * GET /api/v1/chat/sessions
     * List all chat sessions for the authenticated user.
     */
    @GetMapping("/sessions")
    public ResponseEntity<ApiResponse<List<ChatSession>>> getSessions(
            @AuthenticationPrincipal UserDetails user) {
        // In production: filter by user
        List<ChatSession> sessions = sessionRepository.findByIsActiveTrueOrderByUpdatedAtDesc();
        return ResponseEntity.ok(ApiResponse.ok(sessions));
    }

    /**
     * POST /api/v1/chat/sessions/{sessionId}/message
     * Send a message and get AI response (synchronous).
     */
    @PostMapping("/sessions/{sessionId}/message")
    public ResponseEntity<ApiResponse<ChatResponse>> sendMessage(
            @PathVariable UUID sessionId,
            @Valid @RequestBody ChatRequest request,
            @AuthenticationPrincipal UserDetails user) {

        ChatResponse response = chatService.chat(sessionId, request, user.getUsername());
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    /**
     * GET /api/v1/chat/sessions/{sessionId}/stream
     * SSE streaming endpoint — sends tokens as they're generated.
     * Use this for real-time typewriter-style response display.
     */
    @GetMapping(value = "/sessions/{sessionId}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamChat(
            @PathVariable UUID sessionId,
            @RequestParam String message,
            @AuthenticationPrincipal UserDetails user) {

        SseEmitter emitter = new SseEmitter(120_000L); // 2-minute timeout

        sseExecutor.submit(() -> {
            try {
                ChatRequest request = new ChatRequest();
                request.setMessage(message);

                ChatResponse response = chatService.chat(sessionId, request, user.getUsername());

                // Simulate streaming by chunking the response
                String fullText = response.getMessage();
                int chunkSize = 15;
                for (int i = 0; i < fullText.length(); i += chunkSize) {
                    String chunk = fullText.substring(i, Math.min(i + chunkSize, fullText.length()));
                    emitter.send(SseEmitter.event()
                        .name("token")
                        .data(chunk));
                    Thread.sleep(30); // ~33 tokens/sec
                }

                // Send final event with sources
                emitter.send(SseEmitter.event()
                    .name("done")
                    .data(response));

                emitter.complete();
            } catch (Exception e) {
                emitter.completeWithError(e);
            }
        });

        return emitter;
    }

    /**
     * GET /api/v1/chat/sessions/{sessionId}/history
     * Retrieve full conversation history for a session.
     */
    @GetMapping("/sessions/{sessionId}/history")
    public ResponseEntity<ApiResponse<Object>> getHistory(
            @PathVariable UUID sessionId,
            @AuthenticationPrincipal UserDetails user) {

        var messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId);
        return ResponseEntity.ok(ApiResponse.ok(messages));
    }

    /**
     * DELETE /api/v1/chat/sessions/{sessionId}
     * Soft-delete (deactivate) a session.
     */
    @DeleteMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<Void>> deleteSession(
            @PathVariable UUID sessionId,
            @AuthenticationPrincipal UserDetails user) {

        sessionRepository.findById(sessionId).ifPresent(s -> {
            s.setActive(false);
            sessionRepository.save(s);
        });
        return ResponseEntity.ok(ApiResponse.ok(null, "Session deleted"));
    }

    /**
     * POST /api/v1/chat/quick
     * Quick one-shot query without session context.
     * Used for simple lookups like "What is the P/E of RELIANCE?"
     */
    @PostMapping("/quick")
    public ResponseEntity<ApiResponse<ChatResponse>> quickQuery(
            @RequestParam String question,
            @AuthenticationPrincipal UserDetails user) {

        ChatSession tempSession = chatService.createSession(
            user.getUsername(), ChatSession.ContextType.GENERAL, null);

        ChatRequest req = new ChatRequest();
        req.setMessage(question);

        ChatResponse response = chatService.chat(tempSession.getId(), req, user.getUsername());
        return ResponseEntity.ok(ApiResponse.ok(response));
    }
}
