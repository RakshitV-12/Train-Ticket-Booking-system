package com.railbook.integration.railkit.dto;

import java.util.List;

/**
 * Normalized external train search results between two station codes.
 */
public record TrainSearchResponse(
        String from,
        String to,
        String date,
        int count,
        List<ExternalTrainItem> trains,
        String fetchedAt,
        boolean cached
) {
    public record ExternalTrainItem(
            String trainNumber,
            String trainName,
            String sourceCode,
            String sourceName,
            String destinationCode,
            String destinationName,
            String fromCode,
            String fromName,
            String toCode,
            String toName,
            String departureTime,
            String arrivalTime,
            String travelTime,
            Object runningDays,
            Object distance,
            Integer halts,
            List<String> classes
    ) {
    }
}
