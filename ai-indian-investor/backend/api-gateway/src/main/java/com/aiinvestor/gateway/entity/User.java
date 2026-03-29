package com.aiinvestor.gateway.entity;

import com.aiinvestor.common.entity.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.util.List;

@Entity
@Table(name = "users", indexes = {
        @Index(name = "idx_users_email", columnList = "email", unique = true)
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class User extends BaseEntity {

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(name = "phone_number")
    private String phoneNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SubscriptionPlan plan;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private boolean active = true;

    // User's watchlist (comma-separated NSE symbols)
    @Column(name = "watchlist", columnDefinition = "TEXT")
    private String watchlist;

    // Alert preferences stored as JSON
    @Column(name = "alert_prefs", columnDefinition = "JSON")
    private String alertPrefs;

    @OneToMany(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Portfolio> portfolios;

    public enum SubscriptionPlan {
        FREE, PRO, ELITE
    }
}
