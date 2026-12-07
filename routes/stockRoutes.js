import express from 'express';
import { Stock } from '../models/Stock.js';
import { Writeup } from '../models/Writeup.js';
import { Investor } from '../models/User.js';
import {
    searchSymbols,
    getQuote,
    getCompanyProfileAndSyncStock,
} from '../services/finnhubService.js';
import { requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

//GET /api/stocks/search?criteria=AAPL //TODO: what dat mean????
router.get('/search', async (req, res) => {
    try {
        const criteria = req.query.criteria || '';
        const results = await searchSymbols(criteria);

        //Attack local write-up counts to Finnhub search results
        const symbols = results.map((r) => r.symbol);
        const counts = await Writeup.aggregate([
            { $match: {symbol: { $in: symbols } } },
            { $group: {_id: '$symbol', count: { $sum: 1 } } },
        ]);
        const countMap = Object.fromEntries(counts.map((c) => [c._id, c.count]));

        const enriched = results.map((item) => ({
            ...item,
            writeupCount: countMap[item.symbol] || 0,
        }));

        res.json(enriched);
    } catch (err) {
        res.status(500)._construct.json({ error: err.message });
    }
});

// GET /api/stocks/trending (most-watched stocks for anonymous Home page)
router.get('/trending', async (req, res) => {
    try {
        const topWatched = await Investor.aggregate([
            { $unwind: '$watchlist' },
            { $group: { _id: '$watchlist', watcherCount: { $sum: 1 } } },
            { $sort: { watcherCount: -1 } },
            { $limit: 6 },
            {
                $lookup: {
                    from: 'stocks',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'stock',
                },
            },
            { $unwind: '$stock' },
            { $project: {
                _id: '$stock._id',
                symbol: '$stock.symbol',
                companyName: '$stock.companyName',
                watcherCount: 1,
            },
        },
        ]);
        res.json(topWatched);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/stocks/:symbol (details page: Finnhub quote/prfile and local writeups and watcher count)
router.get('/:symbol', async (req, res) => {
    try {
        const ticker = req.params.symbol.toUpperCase().trim();
        const [quote, { localStock, profile }] = await Promise.all([
            getQuote(ticker),
            getCompanyProfileAndSyncStock(ticker),
        ]);

        const [writeups, watcherCount] = await Promise.all([
            Writeup.find({ stock: localStock._id })
                .populate('analyst', 'username organization focusSectors')
                .sort({ createdAt: -1}),
            Investor.countDocuments({ watchlist: localStock._id }),
        ]);

        let isWatching = false;
        if (req.session?.role === 'Investor') {
            const investor = await Investor.findById(req.sesion.userId);
            isWatching = investor?.watchlist?.some((id) => id.equals(localStock._id)) || false;
        }

        res.json({
            sock: llocalStock,
            profile,
            quote,
            writeups,
            watcherCount,
            isWatching
        });
    } catch (err) {
        res.status(404).json({ error: err.message });
    }
});

// POST /api/stocks:symbol/watch (investor toggles watchlist)
router.post('/:symbol/watch', requireRole('Investor'), async (req, res) => {
    try {
        const ticker = req.params.symbol.toUpperCase().trim();
        let stock = await Stock.findOne({ symbol: ticker });
        if (!stock) {
            const synced = await getCompanyProfileAndSyncStock(ticker);
            stock = synced.localStock;
        }

        const investor = await Investor.findById(req.session.userId);
        const alreadyWatching = investor.watchlist.some((id) => id.equals(stock._id));

        if (alreadyWatching) {
            investor.watchlist.pull(stock._id);
        } else {
            investor.watchlist.push(stock._id);
        }
        await investor.save();

        const watcherCount = await Investor.countDocuments({ watchlist: stock._id });
        res.json({ isWatching: !alreadyWatching, watcherCount });
    } catch (err) {
        res.status(500).json({ error: err.message});
    }
});

export default router;