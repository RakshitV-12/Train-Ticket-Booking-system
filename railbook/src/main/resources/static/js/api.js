export class ApiError extends Error {
    constructor(status, message, validationErrors = null) {
        super(message || 'Request failed');
        this.status = status;
        this.validationErrors = validationErrors;
    }
}

async function apiRequest(url) {
    const response = await fetch(url, {
        headers: {
            Accept: 'application/json'
        }
    });

    const text = await response.text();
    let payload = null;
    if (text) {
        try {
            payload = JSON.parse(text);
        } catch {
            payload = { message: text };
        }
    }

    if (!response.ok) {
        const message = payload?.message || payload?.error || `HTTP ${response.status}`;
        throw new ApiError(response.status, message, payload?.validationErrors || null);
    }

    return payload;
}

export const RailKitApi = {
    searchStations(query) {
        const params = new URLSearchParams({ query });
        return apiRequest(`/api/railway/stations?${params.toString()}`);
    },

    searchTrainsBetween(from, to, date = '') {
        const params = new URLSearchParams({ from, to });
        if (date) {
            params.set('date', date);
        }
        return apiRequest(`/api/railway/trains/between?${params.toString()}`);
    },

    getTrainDetails(trainNumber) {
        return apiRequest(`/api/railway/trains/${encodeURIComponent(trainNumber)}`);
    },

    getLiveStatus(trainNumber, date = '') {
        const params = new URLSearchParams();
        if (date) {
            params.set('date', date);
        }
        const suffix = params.toString() ? `?${params.toString()}` : '';
        return apiRequest(`/api/railway/trains/${encodeURIComponent(trainNumber)}/live${suffix}`);
    },

    getAvailability(trainNumber, from, to, date, travelClass = '3A', quota = 'GN') {
        const params = new URLSearchParams({
            trainNumber,
            from,
            to,
            date,
            class: travelClass,
            quota
        });
        return apiRequest(`/api/railway/availability?${params.toString()}`);
    },

    getPnrStatus(pnr) {
        return apiRequest(`/api/railway/pnr/${encodeURIComponent(pnr)}`);
    }
};

export function getTodayIso() {
    const now = new Date();
    const tzOffset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffset).toISOString().slice(0, 10);
}

export function formatDateTime(dtStr) {
    if (!dtStr) {
        return '';
    }
    const parsed = new Date(dtStr);
    if (Number.isNaN(parsed.getTime())) {
        return dtStr;
    }
    return parsed.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

export function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
