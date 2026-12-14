package com.railbook.integration.railkit;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.railbook.exception.ResourceNotFoundException;
import com.railbook.exception.UpstreamServiceException;
import com.railbook.exception.ValidationException;
import com.railbook.integration.railkit.dto.AvailabilityResponse;
import com.railbook.integration.railkit.dto.LiveStatusResponse;
import com.railbook.integration.railkit.dto.PnrStatusResponse;
import com.railbook.integration.railkit.dto.StationResponse;
import com.railbook.integration.railkit.dto.TrainDetailsResponse;
import com.railbook.integration.railkit.dto.TrainSearchResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.net.SocketTimeoutException;
import java.util.function.Supplier;

/**
 * HTTP client for querying the private railkit-bridge Node.js service.
 */
@Component
public class RailKitClient {

    private static final String INTERNAL_TOKEN_HEADER = "X-Internal-Token";

    private final RestClient restClient;
    private final RailKitProperties properties;
    private final ObjectMapper objectMapper;

    public RailKitClient(RestClient railKitRestClient, RailKitProperties properties, ObjectMapper objectMapper) {
        this.restClient = railKitRestClient;
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    public StationResponse searchStations(String query) {
        return execute(() -> restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/railway/stations")
                        .queryParam("q", query)
                        .build())
                .header(INTERNAL_TOKEN_HEADER, requireToken())
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(StationResponse.class));
    }

    public TrainSearchResponse searchTrainsBetween(String fromCode, String toCode, String date) {
        return execute(() -> restClient.get()
                .uri(uriBuilder -> {
                    var builder = uriBuilder
                            .path("/railway/trains/between")
                            .queryParam("from", fromCode)
                            .queryParam("to", toCode);
                    if (date != null && !date.isBlank()) {
                        builder.queryParam("date", date);
                    }
                    return builder.build();
                })
                .header(INTERNAL_TOKEN_HEADER, requireToken())
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(TrainSearchResponse.class));
    }

    public TrainDetailsResponse getTrainDetails(String trainNumber) {
        return execute(() -> restClient.get()
                .uri("/railway/trains/{number}", trainNumber)
                .header(INTERNAL_TOKEN_HEADER, requireToken())
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(TrainDetailsResponse.class));
    }

    public LiveStatusResponse getLiveStatus(String trainNumber, String date) {
        return execute(() -> restClient.get()
                .uri(uriBuilder -> {
                    var builder = uriBuilder.path("/railway/trains/{number}/live");
                    if (date != null && !date.isBlank()) {
                        builder.queryParam("date", date);
                    }
                    return builder.build(trainNumber);
                })
                .header(INTERNAL_TOKEN_HEADER, requireToken())
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(LiveStatusResponse.class));
    }

    public AvailabilityResponse getAvailability(
            String trainNumber,
            String fromCode,
            String toCode,
            String date,
            String travelClass,
            String quota) {
        return execute(() -> restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/railway/availability")
                        .queryParam("trainNumber", trainNumber)
                        .queryParam("from", fromCode)
                        .queryParam("to", toCode)
                        .queryParam("date", date)
                        .queryParam("class", travelClass)
                        .queryParam("quota", quota)
                        .build())
                .header(INTERNAL_TOKEN_HEADER, requireToken())
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(AvailabilityResponse.class));
    }

    public PnrStatusResponse getPnrStatus(String pnr) {
        return execute(() -> restClient.get()
                .uri("/railway/pnr/{pnr}", pnr)
                .header(INTERNAL_TOKEN_HEADER, requireToken())
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(PnrStatusResponse.class));
    }

    private String requireToken() {
        String token = properties.token();
        if (token == null || token.isBlank()) {
            throw new UpstreamServiceException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "RailKit bridge internal token is not configured. Set RAILKIT_INTERNAL_TOKEN."
            );
        }
        return token.trim();
    }

    private <T> T execute(Supplier<T> call) {
        try {
            T body = call.get();
            if (body == null) {
                throw new UpstreamServiceException(HttpStatus.BAD_GATEWAY, "Empty response received from RailKit bridge.");
            }
            return body;
        } catch (RestClientResponseException ex) {
            throw mapResponseException(ex);
        } catch (ResourceAccessException ex) {
            if (ex.getCause() instanceof SocketTimeoutException) {
                throw new UpstreamServiceException(
                        HttpStatus.GATEWAY_TIMEOUT,
                        "RailKit bridge request timed out.",
                        ex
                );
            }
            throw new UpstreamServiceException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "RailKit bridge service is currently unreachable.",
                    ex
            );
        }
    }

    private RuntimeException mapResponseException(RestClientResponseException ex) {
        HttpStatusCode code = ex.getStatusCode();
        String message = extractErrorMessage(ex.getResponseBodyAsString(), ex.getStatusText());

        if (code.value() == HttpStatus.BAD_REQUEST.value()) {
            return new ValidationException(message);
        }
        if (code.value() == HttpStatus.NOT_FOUND.value()) {
            return new ResourceNotFoundException(message);
        }
        if (code.value() == HttpStatus.UNAUTHORIZED.value()) {
            return new UpstreamServiceException(
                    HttpStatus.BAD_GATEWAY,
                    "RailKit bridge rejected internal authentication token.",
                    ex
            );
        }
        if (code.value() == HttpStatus.FORBIDDEN.value()) {
            return new UpstreamServiceException(HttpStatus.FORBIDDEN, message, ex);
        }
        if (code.value() == HttpStatus.TOO_MANY_REQUESTS.value()) {
            return new UpstreamServiceException(HttpStatus.TOO_MANY_REQUESTS, message, ex);
        }
        if (code.value() == HttpStatus.GATEWAY_TIMEOUT.value()) {
            return new UpstreamServiceException(HttpStatus.GATEWAY_TIMEOUT, message, ex);
        }
        if (code.value() == HttpStatus.SERVICE_UNAVAILABLE.value()) {
            return new UpstreamServiceException(HttpStatus.SERVICE_UNAVAILABLE, message, ex);
        }
        return new UpstreamServiceException(HttpStatus.BAD_GATEWAY, message, ex);
    }

    private String extractErrorMessage(String body, String fallback) {
        if (body != null && !body.isBlank()) {
            try {
                JsonNode root = objectMapper.readTree(body);
                if (root.hasNonNull("error") && !root.get("error").asText().isBlank()) {
                    return root.get("error").asText();
                }
                if (root.hasNonNull("message") && !root.get("message").asText().isBlank()) {
                    return root.get("message").asText();
                }
            } catch (Exception ignored) {
                // Fall back to status text if upstream returned non-JSON.
            }
        }
        return (fallback != null && !fallback.isBlank()) ? fallback : "RailKit bridge returned an error.";
    }
}
