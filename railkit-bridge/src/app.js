import express from 'express';
import { createInternalAuthMiddleware } from './middleware/internalAuth.js';
import { createRailwayRoutes } from './routes/railwayRoutes.js';
import { createRailkitService } from './services/railkitService.js';
import { BridgeError } from './utils/dateUtils.js';

export function createBridgeApp({ sdk, internalToken, isConfigured }) {
    const app = express();
    app.disable('x-powered-by');
    app.use(express.json());

    app.get('/health', (_req, res) => {
        res.json({
            ok: true,
            configured: Boolean(isConfigured())
        });
    });

    const railkitService = createRailkitService({ sdk, isConfigured });
    app.use('/railway', createInternalAuthMiddleware(internalToken), createRailwayRoutes(railkitService));

    app.use((_req, res) => {
        res.status(404).json({
            success: false,
            error: 'Bridge endpoint not found.'
        });
    });

    app.use((err, _req, res, _next) => {
        if (err instanceof BridgeError) {
            return res.status(err.statusCode).json({
                success: false,
                error: err.message
            });
        }
        return res.status(500).json({
            success: false,
            error: 'Unexpected internal bridge error.'
        });
    });

    return app;
}
