import express from 'express';

export function createRailwayRoutes(railkitService) {
    const router = express.Router();

    router.get('/stations', async (req, res, next) => {
        try {
            const result = await railkitService.searchStations(req.query.q);
            res.json(result);
        } catch (err) {
            next(err);
        }
    });

    router.get('/trains/between', async (req, res, next) => {
        try {
            const result = await railkitService.searchTrainsBetween(
                req.query.from,
                req.query.to,
                req.query.date
            );
            res.json(result);
        } catch (err) {
            next(err);
        }
    });

    router.get('/trains/:number', async (req, res, next) => {
        try {
            const result = await railkitService.getTrainDetails(req.params.number);
            res.json(result);
        } catch (err) {
            next(err);
        }
    });

    router.get('/trains/:number/live', async (req, res, next) => {
        try {
            const result = await railkitService.getLiveStatus(req.params.number, req.query.date);
            res.json(result);
        } catch (err) {
            next(err);
        }
    });

    router.get('/availability', async (req, res, next) => {
        try {
            const result = await railkitService.getAvailability(
                req.query.trainNumber,
                req.query.from,
                req.query.to,
                req.query.date,
                req.query.class,
                req.query.quota
            );
            res.json(result);
        } catch (err) {
            next(err);
        }
    });

    router.get('/pnr/:pnr', async (req, res, next) => {
        try {
            const result = await railkitService.getPnrStatus(req.params.pnr);
            res.json(result);
        } catch (err) {
            next(err);
        }
    });

    return router;
}
