import crypto from 'node:crypto';

/**
 * Rejects requests missing a valid X-Internal-Token header using constant-time comparison.
 */
export function createInternalAuthMiddleware(expectedToken) {
    return function internalAuthMiddleware(req, res, next) {
        if (!expectedToken || String(expectedToken).trim() === '') {
            return res.status(503).json({
                success: false,
                error: 'Internal bridge token is not configured on railkit-bridge.'
            });
        }

        const provided = req.get('x-internal-token');
        if (!provided) {
            return res.status(401).json({
                success: false,
                error: 'Missing X-Internal-Token header.'
            });
        }

        const expectedBuf = Buffer.from(String(expectedToken), 'utf8');
        const providedBuf = Buffer.from(String(provided), 'utf8');
        if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
            return res.status(401).json({
                success: false,
                error: 'Invalid X-Internal-Token header.'
            });
        }

        return next();
    };
}
