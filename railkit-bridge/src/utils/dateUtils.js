const DD_MM_YYYY_REGEX = /^(\d{2})-(\d{2})-(\d{4})$/;
const YYYY_MM_DD_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Validates and converts either DD-MM-YYYY or YYYY-MM-DD into DD-MM-YYYY (RailKit SDK format).
 */
export function toRailKitDate(rawDate) {
    if (rawDate === undefined || rawDate === null || String(rawDate).trim() === '') {
        return null;
    }
    const trimmed = String(rawDate).trim();
    let day;
    let month;
    let year;

    const dmyMatch = trimmed.match(DD_MM_YYYY_REGEX);
    if (dmyMatch) {
        day = Number(dmyMatch[1]);
        month = Number(dmyMatch[2]);
        year = Number(dmyMatch[3]);
    } else {
        const ymdMatch = trimmed.match(YYYY_MM_DD_REGEX);
        if (!ymdMatch) {
            throw new BridgeError(400, 'Invalid date format. Expected DD-MM-YYYY or YYYY-MM-DD.');
        }
        year = Number(ymdMatch[1]);
        month = Number(ymdMatch[2]);
        day = Number(ymdMatch[3]);
    }

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
    ) {
        throw new BridgeError(400, `Invalid calendar date: ${trimmed}`);
    }

    return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
}

/**
 * Returns today's date in IST (Asia/Kolkata) formatted as DD-MM-YYYY.
 */
export function todayIstRailKitDate(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    }).formatToParts(now);

    const day = parts.find((p) => p.type === 'day')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const year = parts.find((p) => p.type === 'year')?.value;
    return `${day}-${month}-${year}`;
}

export class BridgeError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}
