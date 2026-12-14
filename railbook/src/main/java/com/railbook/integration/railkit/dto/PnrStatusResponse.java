package com.railbook.integration.railkit.dto;

import java.util.List;

/**
 * Normalized 10-digit IRCTC PNR status returned from RailKit.
 */
public record PnrStatusResponse(
        String pnr,
        String trainNumber,
        String trainName,
        String dateOfJourney,
        String arrivalDate,
        String travelClass,
        String quota,
        String sourceCode,
        String sourceName,
        String destinationCode,
        String destinationName,
        String chartStatus,
        Integer fare,
        List<PnrPassengerStatus> passengers,
        String fetchedAt,
        boolean cached
) {
    public record PnrPassengerStatus(
            String serialNumber,
            String bookingStatus,
            String currentStatus
    ) {
    }
}
