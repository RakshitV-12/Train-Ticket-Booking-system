package com.railbook.service;

import com.railbook.exception.ValidationException;
import com.railbook.integration.railkit.RailKitClient;
import com.railbook.integration.railkit.dto.AvailabilityResponse;
import com.railbook.integration.railkit.dto.LiveStatusResponse;
import com.railbook.integration.railkit.dto.PnrStatusResponse;
import com.railbook.integration.railkit.dto.StationResponse;
import com.railbook.integration.railkit.dto.TrainDetailsResponse;
import com.railbook.integration.railkit.dto.TrainSearchResponse;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import java.util.regex.Pattern;

/**
 * Coordinates external railway data lookups via the RailKit bridge with input validation and TTL caching.
 */
@Service
public class RailwayDataService {

    private static final Pattern STATION_CODE_PATTERN = Pattern.compile("^[A-Z]{1,5}$");
    private static final Pattern TRAIN_NUMBER_PATTERN = Pattern.compile("^\\d{5}$");
    private static final Pattern PNR_PATTERN = Pattern.compile("^\\d{10}$");
    private static final Set<String> ALLOWED_COACHES = Set.of("2S", "SL", "3A", "3E", "2A", "1A", "CC", "EC");
    private static final Set<String> ALLOWED_QUOTAS = Set.of("GN", "LD", "SS", "TQ");

    private static final DateTimeFormatter DMY_FORMAT = DateTimeFormatter.ofPattern("dd-MM-uuuu")
            .withResolverStyle(ResolverStyle.STRICT);
    private static final DateTimeFormatter ISO_FORMAT = DateTimeFormatter.ofPattern("uuuu-MM-dd")
            .withResolverStyle(ResolverStyle.STRICT);
    private static final ZoneId IST_ZONE = ZoneId.of("Asia/Kolkata");

    private static final long STATIONS_TTL_MS = Duration.ofHours(24).toMillis();
    private static final long SEARCH_TTL_MS = Duration.ofHours(6).toMillis();
    private static final long TRAIN_INFO_TTL_MS = Duration.ofHours(24).toMillis();
    private static final long AVAILABILITY_TTL_MS = Duration.ofMinutes(15).toMillis();
    private static final long LIVE_TTL_MS = Duration.ofMinutes(3).toMillis();
    private static final long PNR_TTL_MS = Duration.ofMinutes(5).toMillis();

    private final RailKitClient railKitClient;
    private final Map<String, CacheEntry<?>> cache = new ConcurrentHashMap<>();

    public RailwayDataService(RailKitClient railKitClient) {
        this.railKitClient = railKitClient;
    }

    public StationResponse searchStations(String query) {
        String trimmed = query == null ? "" : query.trim();
        if (trimmed.length() < 2) {
            throw new ValidationException("Station search query must be at least 2 characters.");
        }
        String key = "stations:" + trimmed.toLowerCase();
        return getOrCompute(key, STATIONS_TTL_MS, () -> railKitClient.searchStations(trimmed));
    }

    public TrainSearchResponse searchTrainsBetween(String fromCode, String toCode, String rawDate) {
        String from = normalizeStationCode(fromCode, "Source station code");
        String to = normalizeStationCode(toCode, "Destination station code");
        if (from.equals(to)) {
            throw new ValidationException("Source and destination station codes cannot be the same.");
        }
        String normalizedDate = normalizeOptionalDate(rawDate);
        String key = "between:" + from + ":" + to + ":" + (normalizedDate == null ? "ANY" : normalizedDate);
        return getOrCompute(key, SEARCH_TTL_MS, () -> railKitClient.searchTrainsBetween(from, to, normalizedDate));
    }

    public TrainDetailsResponse getTrainDetails(String rawTrainNumber) {
        String trainNumber = normalizeTrainNumber(rawTrainNumber);
        String key = "train:" + trainNumber;
        return getOrCompute(key, TRAIN_INFO_TTL_MS, () -> railKitClient.getTrainDetails(trainNumber));
    }

    public LiveStatusResponse getLiveStatus(String rawTrainNumber, String rawDate) {
        String trainNumber = normalizeTrainNumber(rawTrainNumber);
        String date = normalizeOptionalDate(rawDate);
        if (date == null) {
            date = LocalDate.now(IST_ZONE).format(DMY_FORMAT);
        }
        final String targetDate = date;
        String key = "live:" + trainNumber + ":" + targetDate;
        return getOrCompute(key, LIVE_TTL_MS, () -> railKitClient.getLiveStatus(trainNumber, targetDate));
    }

    public AvailabilityResponse getAvailability(
            String rawTrainNumber,
            String rawFrom,
            String rawTo,
            String rawDate,
            String rawClass,
            String rawQuota) {
        String trainNumber = normalizeTrainNumber(rawTrainNumber);
        String from = normalizeStationCode(rawFrom, "Source station code");
        String to = normalizeStationCode(rawTo, "Destination station code");
        if (from.equals(to)) {
            throw new ValidationException("Source and destination station codes cannot be the same.");
        }
        String date = normalizeOptionalDate(rawDate);
        if (date == null) {
            throw new ValidationException("Journey date is required (DD-MM-YYYY or YYYY-MM-DD).");
        }
        String travelClass = (rawClass == null || rawClass.isBlank()) ? "3A" : rawClass.trim().toUpperCase();
        if (!ALLOWED_COACHES.contains(travelClass)) {
            throw new ValidationException("Unsupported coach class '" + travelClass + "'. Allowed: " + String.join(", ", ALLOWED_COACHES));
        }
        String quota = (rawQuota == null || rawQuota.isBlank()) ? "GN" : rawQuota.trim().toUpperCase();
        if (!ALLOWED_QUOTAS.contains(quota)) {
            throw new ValidationException("Unsupported quota '" + quota + "'. Allowed: " + String.join(", ", ALLOWED_QUOTAS));
        }

        String key = String.join(":", "avail", trainNumber, from, to, date, travelClass, quota);
        return getOrCompute(key, AVAILABILITY_TTL_MS,
                () -> railKitClient.getAvailability(trainNumber, from, to, date, travelClass, quota));
    }

    public PnrStatusResponse getPnrStatus(String rawPnr) {
        String digits = rawPnr == null ? "" : rawPnr.replaceAll("\\D", "");
        if (!PNR_PATTERN.matcher(digits).matches()) {
            throw new ValidationException("PNR number must be exactly 10 digits.");
        }
        String key = "pnr:" + digits;
        return getOrCompute(key, PNR_TTL_MS, () -> railKitClient.getPnrStatus(digits));
    }

    public void clearCache() {
        cache.clear();
    }

    private String normalizeStationCode(String raw, String label) {
        String code = raw == null ? "" : raw.trim().toUpperCase();
        if (!STATION_CODE_PATTERN.matcher(code).matches()) {
            throw new ValidationException(label + " must be 1 to 5 letters (e.g. NDLS).");
        }
        return code;
    }

    private String normalizeTrainNumber(String raw) {
        String number = raw == null ? "" : raw.trim();
        if (!TRAIN_NUMBER_PATTERN.matcher(number).matches()) {
            throw new ValidationException("Train number must be exactly 5 digits.");
        }
        return number;
    }

    private String normalizeOptionalDate(String rawDate) {
        if (rawDate == null || rawDate.isBlank()) {
            return null;
        }
        String trimmed = rawDate.trim();
        try {
            if (trimmed.matches("\\d{2}-\\d{2}-\\d{4}")) {
                LocalDate parsed = LocalDate.parse(trimmed, DMY_FORMAT);
                return parsed.format(DMY_FORMAT);
            }
            if (trimmed.matches("\\d{4}-\\d{2}-\\d{2}")) {
                LocalDate parsed = LocalDate.parse(trimmed, ISO_FORMAT);
                return parsed.format(DMY_FORMAT);
            }
        } catch (DateTimeParseException ex) {
            throw new ValidationException("Invalid calendar date: " + trimmed);
        }
        throw new ValidationException("Invalid date format. Expected DD-MM-YYYY or YYYY-MM-DD.");
    }

    @SuppressWarnings("unchecked")
    private <T> T getOrCompute(String key, long ttlMs, Supplier<T> loader) {
        long now = System.currentTimeMillis();
        CacheEntry<?> existing = cache.get(key);
        if (existing != null && now <= existing.expiresAt()) {
            return (T) existing.value();
        }
        T loaded = loader.get();
        cache.put(key, new CacheEntry<>(loaded, now + ttlMs));
        return loaded;
    }

    private record CacheEntry<T>(T value, long expiresAt) {
    }
}
