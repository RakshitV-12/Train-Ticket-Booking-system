package com.railbook.dto;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * Standardized JSON error payload returned by {@link com.railbook.exception.GlobalExceptionHandler}.
 */
public record ErrorResponse(
        LocalDateTime timestamp,
        int status,
        String error,
        String message,
        String path,
        Map<String, String> validationErrors
) {
}
