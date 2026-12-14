package com.railbook.integration.railkit.dto;

import java.util.List;
import java.util.Map;

/**
 * Normalized live running status for an external Indian Railways train.
 */
public record LiveStatusResponse(
        String trainNumber,
        String trainName,
        String date,
        String sourceCode,
        String sourceName,
        String destinationCode,
        String destinationName,
        String currentStationCode,
        String currentStationName,
        String statusNote,
        String lastUpdate,
        Map<String, Object> progress,
        List<Map<String, Object>> timeline,
        String fetchedAt,
        boolean cached
) {
}
