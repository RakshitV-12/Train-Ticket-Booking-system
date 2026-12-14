package com.railbook.integration.railkit;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuration properties for connecting to the internal railkit-bridge Node.js service.
 */
@ConfigurationProperties(prefix = "railkit.bridge")
public record RailKitProperties(
        String url,
        String token,
        int connectTimeoutMs,
        int readTimeoutMs
) {
    public RailKitProperties {
        if (url == null || url.isBlank()) {
            url = "http://localhost:3001";
        }
        if (connectTimeoutMs <= 0) {
            connectTimeoutMs = 3000;
        }
        if (readTimeoutMs <= 0) {
            readTimeoutMs = 10000;
        }
    }
}
