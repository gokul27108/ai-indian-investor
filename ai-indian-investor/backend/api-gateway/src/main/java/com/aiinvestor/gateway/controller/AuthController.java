package com.aiinvestor.gateway.controller;

import com.aiinvestor.common.dto.ApiResponse;
import com.aiinvestor.common.security.JwtUtil;
import com.aiinvestor.gateway.dto.AuthRequest;
import com.aiinvestor.gateway.dto.AuthResponse;
import com.aiinvestor.gateway.dto.RegisterRequest;
import com.aiinvestor.gateway.entity.User;
import com.aiinvestor.gateway.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final UserService userService;
    private final JwtUtil jwtUtil;

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(
            @Valid @RequestBody RegisterRequest request) {

        User user = userService.register(request);
        String token = jwtUtil.generateToken(user.getEmail());

        return ResponseEntity.ok(ApiResponse.ok(
                AuthResponse.builder()
                        .token(token)
                        .email(user.getEmail())
                        .fullName(user.getFullName())
                        .plan(user.getPlan().name())
                        .build(),
                "Registration successful"
        ));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody AuthRequest request) {

        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword()));

        User user = userService.findByEmail(request.getEmail());
        String token = jwtUtil.generateToken(user.getEmail());

        return ResponseEntity.ok(ApiResponse.ok(
                AuthResponse.builder()
                        .token(token)
                        .email(user.getEmail())
                        .fullName(user.getFullName())
                        .plan(user.getPlan().name())
                        .build()
        ));
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<AuthResponse>> refresh(
            @RequestHeader("Authorization") String bearerToken) {

        String oldToken = bearerToken.substring(7);
        if (!jwtUtil.validateToken(oldToken)) {
            return ResponseEntity.status(401)
                    .body(ApiResponse.error("Invalid or expired token"));
        }
        String username = jwtUtil.getUsernameFromToken(oldToken);
        String newToken = jwtUtil.generateToken(username);
        User user = userService.findByEmail(username);

        return ResponseEntity.ok(ApiResponse.ok(
                AuthResponse.builder()
                        .token(newToken)
                        .email(user.getEmail())
                        .fullName(user.getFullName())
                        .plan(user.getPlan().name())
                        .build()
        ));
    }
}
