package com.railbook.integration.railkit.dto;

import java.util.List;

/**
 * Normalized external class-wise seat availability and fare details returned from RailKit.
 */
public record AvailabilityResponse(
        String trainNumber,
        String trainName,
        String from,
        String to,
        String travelClass,
        String quota,
        FareSummary fare,
        List<AvailabilityEntry> availability,
        String fetchedAt,
        boolean cached
) {
    public record FareSummary(
            Integer baseFare,
            Integer reservationCharge,
            Integer superfastCharge,
            Integer totalFare
    ) {
    }

    public record AvailabilityEntry(
            String date,
            String status,
            String availabilityText,
            String prediction
    ) {
    }
}
