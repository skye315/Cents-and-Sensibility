import express from 'express';
import mongoose from 'mongoose';
import { Stock } from '../models/Stock.js';
import { Writeup } from '../models/Writeup.js';
import { Investor } from '../models/User.js';
import { Trade } from '../models/Trade.js';
import {
    searchSymbols,
    getQuote,
    getCompanyProfileAndSyncStock,
} from '../services/finnhubService.js';
import { requireRole } from '../middleware/authMiddleware.js';
import { computeHoldings } from '../services/holdings.js';

const router = express.Router();

//GET /api/stocks/search?criteria=AAPL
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
        res.status(500).json({ error: err.message });
    }
});

// Most-watched stocks across all investors
async function getMostWatched(limit) {
    return Investor.aggregate([
        { $unwind: '$watchlist' },
        { $group: { _id: '$watchlist', watcherCount: { $sum: 1 } } },
        { $sort: { watcherCount: -1 } },
        { $limit: limit },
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
}

// GET /api/stocks/trending (most-watched stocks for anonymous Home page)
router.get('/trending', async (req, res) => {
    try {
        res.json(await getMostWatched(6));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/stocks/updates (Home "Latest Updates": how the stocks you follow are moving today)
//   Investor -> stocks they own or watch
//   Analyst  -> stocks they have written about
//   Anonymous -> the most-watched stocks
router.get('/updates', async (req, res) => {
    try {
        const role = req.session?.role;
        const userId = req.session?.userId;
        const MAX = 10;
        let kind = 'public';
        let entries = [];

        if (role === 'Investor') {
            kind = 'investor';
            const [investor, held] = await Promise.all([
                Investor.findById(userId).populate('watchlist'),
                Trade.aggregate([
                    { $match: { investor: new mongoose.Types.ObjectId(userId) } },
                    { $group: {
                        _id: '$symbol',
                        shares: { $sum: { $cond: [{ $eq: ['$side', 'BUY'] }, '$quantity', { $multiply: ['$quantity', -1] }] } },
                    } },
                    { $match: { shares: { $gt: 0 } } },
                ]),
            ]);
            const watched = new Set((investor?.watchlist || []).map((st) => st.symbol));
            const map = new Map();
            for (const h of held) {
                map.set(h._id, { symbol: h._id, shares: h.shares, watching: watched.has(h._id) });
            }
            for (const symbol of watched) {
                if (!map.has(symbol)) map.set(symbol, { symbol, shares: 0, watching: true });
            }
            entries = [...map.values()].slice(0, MAX); // owned stocks come first
        } else if (role === 'Analyst') {
            kind = 'analyst';
            const symbols = await Writeup.distinct('symbol', { analyst: userId });
            entries = symbols.slice(0, MAX).map((symbol) => ({ symbol, shares: 0, watching: false }));
        } else {
            const top = await getMostWatched(6);
            entries = top.map((t) => ({ symbol: t.symbol, shares: 0, watching: false, watcherCount: t.watcherCount }));
        }

        const stocks = await Stock.find({ symbol: { $in: entries.map((e) => e.symbol) } });
        const names = new Map(stocks.map((st) => [st.symbol, st.companyName]));

        // Quotes are cached for a short time in the service, so this stays cheap
        const settled = await Promise.allSettled(entries.map((e) => getQuote(e.symbol)));
        const items = [];
        settled.forEach((r, i) => {
            if (r.status !== 'fulfilled') return;
            const q = r.value;
            items.push({
                ...entries[i],
                companyName: names.get(entries[i].symbol) || entries[i].symbol,
                currentPrice: q.currentPrice,
                change: q.change,
                percentChange: q.percentChange,
            });
        });
        items.sort((a, b) => Math.abs(b.percentChange ?? 0) - Math.abs(a.percentChange ?? 0));

        res.json({ kind, items });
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
        let position = null; // how many shares the logged-in investor owns of this stock
        if (req.session?.role === 'Investor') {
            const [investor, trades] = await Promise.all([
                Investor.findById(req.session.userId),
                Trade.find({ investor: req.session.userId, symbol: ticker }),
            ]);
            isWatching = investor?.watchlist?.some((id) => id.equals(localStock._id)) || false;
            const holding = computeHoldings(trades)[0];
            position = holding
                ? { shares: holding.shares, avgCost: holding.avgPrice, totalCost: holding.totalCost }
                : { shares: 0, avgCost: 0, totalCost: 0 };
        }

        res.json({
            stock: localStock,
            profile,
            quote,
            writeups,
            watcherCount,
            isWatching,
            position,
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