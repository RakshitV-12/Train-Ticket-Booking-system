import { BridgeError, toRailKitDate, todayIstRailKitDate } from '../utils/dateUtils.js';

const STATION_CODE_REGEX = /^[A-Z]{1,5}$/;
const TRAIN_NUMBER_REGEX = /^\d{5}$/;
const PNR_REGEX = /^\d{10}$/;
const ALLOWED_COACHES = new Set(['2S', 'SL', '3A', '3E', '2A', '1A', 'CC', 'EC']);
const ALLOWED_QUOTAS = new Set(['GN', 'LD', 'SS', 'TQ']);

const CACHE_TTLS = {
    stations: 24 * 60 * 60 * 1000,
    between: 6 * 60 * 60 * 1000,
    trainInfo: 24 * 60 * 60 * 1000,
    availability: 15 * 60 * 1000,
    live: 3 * 60 * 1000,
    pnr: 5 * 60 * 1000
};

export function createRailkitService({ sdk, isConfigured }) {
    const cache = new Map();

    function getCached(key) {
        const entry = cache.get(key);
        if (!entry) {
            return null;
        }
        if (Date.now() > entry.expiresAt) {
            cache.delete(key);
            return null;
        }
        return { ...entry.value, cached: true };
    }

    function setCached(key, ttlMs, value) {
        cache.set(key, {
            value,
            expiresAt: Date.now() + ttlMs
        });
        return { ...value, cached: false };
    }

    function assertConfigured() {
        if (!isConfigured()) {
            throw new BridgeError(503, 'RailKit API key is not configured on the bridge.');
        }
    }

    function validateStationCode(raw, label) {
        const code = String(raw ?? '').trim().toUpperCase();
        if (!STATION_CODE_REGEX.test(code)) {
            throw new BridgeError(400, `${label} must be 1 to 5 uppercase letters (e.g. NDLS).`);
        }
        return code;
    }

    function validateTrainNumber(raw) {
        const trainNo = String(raw ?? '').trim();
        if (!TRAIN_NUMBER_REGEX.test(trainNo)) {
            throw new BridgeError(400, 'Train number must be exactly 5 digits.');
        }
        return trainNo;
    }

    async function invokeSdk(cacheKey, ttlMs, fn, normalize) {
        const cached = getCached(cacheKey);
        if (cached) {
            return cached;
        }

        assertConfigured();

        let raw;
        try {
            raw = await fn();
        } catch (err) {
            throw new BridgeError(502, err?.message || 'Failed to communicate with RailKit SDK.');
        }

        if (!raw || raw.success !== true) {
            throw mapSdkFailure(raw);
        }

        const normalized = normalize(raw.data || {});
        return setCached(cacheKey, ttlMs, normalized);
    }

    return {
        async searchStations(query) {
            const trimmed = String(query ?? '').trim();
            if (trimmed.length < 2) {
                throw new BridgeError(400, 'Station search query must be at least 2 characters.');
            }
            const cacheKey = `stations:${trimmed.toLowerCase()}`;
            return invokeSdk(
                cacheKey,
                CACHE_TTLS.stations,
                () => sdk.stationsByName(trimmed),
                (data) => {
                    const stations = Array.isArray(data.stations) ? data.stations : [];
                    return {
                        query: data.query || trimmed,
                        count: stations.length,
                        stations: stations.map((s) => ({
                            code: s.code || '',
                            name: s.name || '',
                            lat: s.lat ?? null,
                            lon: s.lon ?? null
                        })),
                        fetchedAt: new Date().toISOString()
                    };
                }
            );
        },

        async searchTrainsBetween(rawFrom, rawTo, rawDate) {
            const from = validateStationCode(rawFrom, 'Source station code');
            const to = validateStationCode(rawTo, 'Destination station code');
            if (from === to) {
                throw new BridgeError(400, 'Source and destination station codes cannot be the same.');
            }
            const date = rawDate ? toRailKitDate(rawDate) : null;
            const cacheKey = `between:${from}:${to}:${date || 'ANY'}`;

            return invokeSdk(
                cacheKey,
                CACHE_TTLS.between,
                () => (date
                    ? sdk.searchTrainBetweenStations(from, to, date)
                    : sdk.searchTrainBetweenStations(from, to)),
                (data) => {
                    const list = Array.isArray(data) ? data : (Array.isArray(data.trains) ? data.trains : []);
                    return {
                        from,
                        to,
                        date,
                        count: list.length,
                        trains: list.map((t) => ({
                            trainNumber: t.train_no || t.trainNo || '',
                            trainName: t.train_name || t.trainName || '',
                            sourceCode: t.source_stn_code || t.from_stn_code || from,
                            sourceName: t.source_stn_name || '',
                            destinationCode: t.dstn_stn_code || t.to_stn_code || to,
                            destinationName: t.dstn_stn_name || '',
                            fromCode: t.from_stn_code || from,
                            fromName: t.from_stn_name || '',
                            toCode: t.to_stn_code || to,
                            toName: t.to_stn_name || '',
                            departureTime: t.from_time || t.departure_time || '--:--',
                            arrivalTime: t.to_time || t.arrival_time || '--:--',
                            travelTime: t.travel_time || '',
                            runningDays: t.running_days ?? null,
                            distance: t.distance ?? null,
                            halts: t.halts ?? null,
                            classes: Array.isArray(t.classes) ? t.classes : []
                        })),
                        fetchedAt: new Date().toISOString()
                    };
                }
            );
        },

        async getTrainDetails(rawTrainNumber) {
            const trainNumber = validateTrainNumber(rawTrainNumber);
            const cacheKey = `train:${trainNumber}`;

            return invokeSdk(
                cacheKey,
                CACHE_TTLS.trainInfo,
                () => sdk.getTrainInfo(trainNumber),
                (data) => {
                    const info = data.trainInfo || data;
                    const route = Array.isArray(data.route) ? data.route : [];
                    return {
                        trainNumber: info.train_no || info.trainNo || trainNumber,
                        trainName: info.train_name || info.trainName || '',
                        sourceCode: info.from_stn_code || '',
                        sourceName: info.from_stn_name || '',
                        destinationCode: info.to_stn_code || '',
                        destinationName: info.to_stn_name || '',
                        departureTime: info.from_time || '',
                        arrivalTime: info.to_time || '',
                        travelTime: info.travel_time || '',
                        runningDays: info.running_days ?? null,
                        trainType: info.type || '',
                        totalDistanceKm: info.total_distance ?? null,
                        classes: Array.isArray(info.classes) ? info.classes : [],
                        route: route.map((stop, index) => ({
                            stopOrder: index + 1,
                            stationCode: stop.stnCode || stop.stationCode || '',
                            stationName: stop.stnName || stop.stationName || '',
                            arrival: stop.arrival || '--',
                            departure: stop.departure || '--',
                            halt: stop.halt || '',
                            distance: stop.distance ?? null,
                            day: stop.day ?? null,
                            platform: stop.platform ?? null
                        })),
                        fetchedAt: new Date().toISOString()
                    };
                }
            );
        },

        async getLiveStatus(rawTrainNumber, rawDate) {
            const trainNumber = validateTrainNumber(rawTrainNumber);
            const date = rawDate ? toRailKitDate(rawDate) : todayIstRailKitDate();
            const cacheKey = `live:${trainNumber}:${date}`;

            return invokeSdk(
                cacheKey,
                CACHE_TTLS.live,
                () => sdk.trackTrain(trainNumber, date),
                (data) => ({
                    trainNumber: data.trainNo || trainNumber,
                    trainName: data.trainName || '',
                    date: data.date || date,
                    sourceCode: data.sourceStationCode || '',
                    sourceName: data.sourceStationName || '',
                    destinationCode: data.destinationStationCode || '',
                    destinationName: data.destinationStationName || '',
                    currentStationCode: data.currentStationCode || '',
                    currentStationName: data.currentStationName || '',
                    statusNote: data.statusNote || '',
                    lastUpdate: data.lastUpdate || '',
                    progress: data.progress || null,
                    timeline: Array.isArray(data.timeline) ? data.timeline : [],
                    fetchedAt: new Date().toISOString()
                })
            );
        },

        async getAvailability(rawTrainNumber, rawFrom, rawTo, rawDate, rawCoach, rawQuota) {
            const trainNumber = validateTrainNumber(rawTrainNumber);
            const from = validateStationCode(rawFrom, 'Source station code');
            const to = validateStationCode(rawTo, 'Destination station code');
            if (from === to) {
                throw new BridgeError(400, 'Source and destination station codes cannot be the same.');
            }
            const date = toRailKitDate(rawDate);
            if (!date) {
                throw new BridgeError(400, 'Journey date is required (DD-MM-YYYY or YYYY-MM-DD).');
            }

            const travelClass = String(rawCoach || '3A').trim().toUpperCase();
            if (!ALLOWED_COACHES.has(travelClass)) {
                throw new BridgeError(400, `Unsupported coach class '${travelClass}'. Allowed: ${Array.from(ALLOWED_COACHES).join(', ')}`);
            }

            const quota = String(rawQuota || 'GN').trim().toUpperCase();
            if (!ALLOWED_QUOTAS.has(quota)) {
                throw new BridgeError(400, `Unsupported quota '${quota}'. Allowed: ${Array.from(ALLOWED_QUOTAS).join(', ')}`);
            }

            const cacheKey = `avail:${trainNumber}:${from}:${to}:${date}:${travelClass}:${quota}`;

            return invokeSdk(
                cacheKey,
                CACHE_TTLS.availability,
                () => sdk.getAvailability(trainNumber, from, to, date, travelClass, quota),
                (data) => {
                    const train = data.train || {};
                    const fare = data.fare || {};
                    const availability = Array.isArray(data.availability) ? data.availability : [];
                    return {
                        trainNumber: train.trainNo || trainNumber,
                        trainName: train.trainName || '',
                        from: train.from || train.fromStationCode || from,
                        to: train.to || train.toStationCode || to,
                        travelClass: train.travelClass || travelClass,
                        quota: train.quota || quota,
                        fare: {
                            baseFare: fare.baseFare ?? null,
                            reservationCharge: fare.reservationCharge ?? null,
                            superfastCharge: fare.superfastCharge ?? null,
                            totalFare: fare.totalFare ?? null
                        },
                        availability: availability.map((entry) => ({
                            date: entry.date || '',
                            status: entry.status || '',
                            availabilityText: entry.availabilityText || '',
                            prediction: entry.prediction || null
                        })),
                        fetchedAt: new Date().toISOString()
                    };
                }
            );
        },

        async getPnrStatus(rawPnr) {
            const pnr = String(rawPnr ?? '').replace(/\D/g, '');
            if (!PNR_REGEX.test(pnr)) {
                throw new BridgeError(400, 'PNR number must be exactly 10 digits.');
            }
            const cacheKey = `pnr:${pnr}`;
            return invokeSdk(
                cacheKey,
                CACHE_TTLS.pnr,
                () => sdk.checkPNRStatus(pnr),
                (data) => {
                    const train = data.train || {};
                    const journey = data.journey || {};
                    const chart = data.chart || {};
                    const booking = data.booking || {};
                    const passengers = Array.isArray(data.passengers) ? data.passengers : [];
                    return {
                        pnr: data.pnr || pnr,
                        trainNumber: train.number || '',
                        trainName: train.name || '',
                        dateOfJourney: journey.dateOfJourney || '',
                        arrivalDate: journey.arrivalDate || '',
                        travelClass: journey.class || '',
                        quota: journey.quota || '',
                        sourceCode: journey.source?.code || '',
                        sourceName: journey.source?.name || '',
                        destinationCode: journey.destination?.code || '',
                        destinationName: journey.destination?.name || '',
                        chartStatus: chart.status || '',
                        fare: booking.fare ?? booking.ticketFare ?? null,
                        passengers: passengers.map((p) => ({
                            serialNumber: p.serialNumber || '',
                            bookingStatus: p.booking?.details || p.booking?.status || '',
                            currentStatus: p.current?.details || p.current?.status || ''
                        })),
                        fetchedAt: new Date().toISOString()
                    };
                }
            );
        }
    };
}

function mapSdkFailure(raw) {
    const errorMsg = raw?.error || 'RailKit SDK returned an unknown error.';
    const lower = errorMsg.toLowerCase();
    let status = Number(raw?.statusCode) || 0;

    if (!status) {
        if (lower.includes('usage limit') || lower.includes('rate limit') || lower.includes('quota')) {
            status = 429;
        } else if (lower.includes('timed out') || lower.includes('timeout')) {
            status = 504;
        } else if (lower.includes('not found')) {
            status = 404;
        } else if (lower.includes('inactive') || lower.includes('forbidden')) {
            status = 403;
        } else if (lower.includes('invalid api key') || lower.includes('unauthorized')) {
            status = 502;
        } else if (lower.includes('invalid') || lower.includes('must be')) {
            status = 400;
        } else {
            status = 502;
        }
    }

    return new BridgeError(status, errorMsg);
}
