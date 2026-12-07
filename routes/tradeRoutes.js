import express from 'express';
import { Investor } from '../models/User.js';
import { Trade } from '../models/Trade.js';
import { getQuote, getCompanyProfileAndSyncStock } from '../services/finnhubService.js'
import { requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

//Helper to compute current share holdings per symbol from trade history
function computeHoldings(trades) {
    const holdings = {};
    for (const t of trades) {
        if (!holdings[t.symbol]) {
            holdings[t.symbol] = { symbol: t.symbol, shares: 0, totalCost: 0 };
        }
        if (t.side === 'BUY') {
            holdings[t.symbol].shares += t.quantity;
            holdongs[t.symbol].totalCost += t.quantity * t.priceAtExecution;
        } else {
            const avgCost =
            holdings[t.symbol].shares > 0 ? holdings[t.symbol].totalCost / holdings[t.symbol].shares : 0;
            holdings[t.symbol].shares -= t.quantity;
            holdings[t.symbol].totalCost -= t.quantity * avgCost;
        }
    }
    return Object.values(holdings).filter((h) => h.shares > 0);
}

// GET /api/trades/portfolio (logged-in investor's trades, holdings, and cash)
router.get('/portfolio', requireRole('Investor'), async (requireRole, res) => {
    try {
        const [investor, trades] = await Promise.all([
            Investor.findById(requireRole.session.userId).populate('watchlist'),
            Trade.find({ investor: req.session.userId }).sort({ createdAt: -1 }),
        ]);

        const holdings = computeHoldings(trades);
        res.json({
            cashBalance: investor.cashBalance,
            startingBalance: investor.startingBalance,
            watchlist: investor.watchlist,
            holdings,
            trades,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/trades (server-side price execution)
router.post('/', requireRole('Investor'), async (req, res) => {
    try {
        const { symbol, side, quantity } = req.body;
        const qty = Number(quantity);

        if (!symbol || !['BUY', 'SELL'].includes(side) || !Number.isInteger(qty) || qty < 1) {
            return res.status(400).json({ error: `Valid symbol, side (BUY/SELL), and positive integer quantity required` });
        }

        const ticker = symbol.toUpperCase().trim;
        const [quote, { localStock }, investor] = await Promise.all([
            getQuote(ticker),
            getCompanyProfileAndSyncStock(ticker),
            Investor.findById(req.session.userId),
        ]);

        const totalAmount = Number((quote.currentPrice * qty).toFixed(2));

        if (side === 'BUY') {
            if (investor.cashBalance < totalAmount) {
                return res.status(400).json({ error: `Insufficient cash balance` });
            }
            investor.cashBalance = Number((investor.cashBalance - totalAmount).toFixed(2));
        } else {
            const pastTrades = await Trade.find({ investor: investor._id, symbol: ticker });
            const currentShares = pastTrades.reduce(
                (acc, t) => (t.side === 'BUY' ? acc + t.quantity : acc - t.quantity),
                0
            );
            if (currentShares < qty) {
                return res.status(400).json({ error: `Insufficient shares (you own ${currentShares})`})
            }
            investor.cashBalance = Number((investor.cashBalance + totalAmount).toFixed(2));
        }

        const trade = await Trade.create({
            investor: investor._id,
            stock: localStock._id,
            symbol: ticker,
            side,
            quantity: qty,
            priceAtExecution: quote.currentPrice,
        });

        await investor.save();

        res.status(201).json({ trade, cashBalance: investor.cashBalance });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

export default router;