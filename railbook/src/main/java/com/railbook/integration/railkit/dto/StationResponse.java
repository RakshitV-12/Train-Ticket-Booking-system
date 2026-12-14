package com.railbook.integration.railkit.dto;

import java.util.List;

/**
 * Normalized station search response returned from RailKit.
 */
public record StationResponse(
        String query,
        int count,
        List<StationItem> stations,
        String fetchedAt,
        boolean cached
) {
    public record StationItem(String code, String name, Double lat, Double lon) {
    }
}
