package com.aiinvestor.gateway.controller;

import com.aiinvestor.common.dto.ApiResponse;
import com.aiinvestor.gateway.dto.HoldingRequest;
import com.aiinvestor.gateway.dto.PortfolioDTO;
import com.aiinvestor.gateway.dto.PortfolioRequest;
import com.aiinvestor.gateway.service.PortfolioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/portfolios")
@RequiredArgsConstructor
public class PortfolioController {

    private final PortfolioService portfolioService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<PortfolioDTO>>> getPortfolios(
            @AuthenticationPrincipal UserDetails user) {
        return ResponseEntity.ok(ApiResponse.ok(
                portfolioService.getPortfolios(user.getUsername())));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<PortfolioDTO>> createPortfolio(
            @Valid @RequestBody PortfolioRequest request,
            @AuthenticationPrincipal UserDetails user) {
        return ResponseEntity.ok(ApiResponse.ok(
                portfolioService.createPortfolio(request, user.getUsername()),
                "Portfolio created"));
    }

    @PostMapping("/{portfolioId}/holdings")
    public ResponseEntity<ApiResponse<PortfolioDTO>> addHolding(
            @PathVariable UUID portfolioId,
            @Valid @RequestBody HoldingRequest request,
            @AuthenticationPrincipal UserDetails user) {
        return ResponseEntity.ok(ApiResponse.ok(
                portfolioService.addHolding(portfolioId, request, user.getUsername()),
                "Holding added"));
    }

    @DeleteMapping("/{portfolioId}/holdings/{holdingId}")
    public ResponseEntity<ApiResponse<Void>> removeHolding(
            @PathVariable UUID portfolioId,
            @PathVariable UUID holdingId,
            @AuthenticationPrincipal UserDetails user) {
        portfolioService.removeHolding(portfolioId, holdingId, user.getUsername());
        return ResponseEntity.ok(ApiResponse.ok(null, "Holding removed"));
    }

    @GetMapping("/{portfolioId}/analysis")
    public ResponseEntity<ApiResponse<Object>> analyzePortfolio(
            @PathVariable UUID portfolioId,
            @AuthenticationPrincipal UserDetails user) {
        return ResponseEntity.ok(ApiResponse.ok(
                portfolioService.analyzePortfolio(portfolioId, user.getUsername())));
    }
}
