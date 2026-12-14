package com.railbook.integration.railkit.dto;

import java.util.List;

/**
 * Normalized train details and scheduled route stops returned from RailKit.
 */
public record TrainDetailsResponse(
        String trainNumber,
        String trainName,
        String sourceCode,
        String sourceName,
        String destinationCode,
        String destinationName,
        String departureTime,
        String arrivalTime,
        String travelTime,
        Object runningDays,
        String trainType,
        Object totalDistanceKm,
        List<String> classes,
        List<ExternalRouteStop> route,
        String fetchedAt,
        boolean cached
) {
    public record ExternalRouteStop(
            int stopOrder,
            String stationCode,
            String stationName,
            String arrival,
            String departure,
            String halt,
            Object distance,
            Object day,
            Object platform
    ) {
    }
}
