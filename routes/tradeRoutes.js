import express from 'express';
import { Investor } from '../models/User.js';
import { Trade } from '../models/Trade.js';
import { Stock } from '../models/Stock.js';
import { getQuote } from '../services/finnhubService.js';
import { requireRole } from '../middleware/authMiddleware.js';
import { computeHoldings } from '../services/holdings.js';

const router = express.Router();

// GET /api/trades/portfolio - Fetch investor balance, holdings, watchlist, and trades
router.get('/portfolio', requireRole('Investor'), async (req, res) => {
  try {
    const [investor, trades] = await Promise.all([
      Investor.findById(req.session.userId).populate('watchlist'),
      Trade.find({ investor: req.session.userId }).sort({ createdAt: -1 }),
    ]);

    if (!investor) {
      return res.status(404).json({ error: 'Investor profile not found' });
    }

    const baseHoldings = computeHoldings(trades);

    // Live prices (quotes are cached briefly, so this stays cheap)
    const settled = await Promise.allSettled(baseHoldings.map((h) => getQuote(h.symbol)));
    const holdings = baseHoldings.map((h, i) => {
      const quote = settled[i].status === 'fulfilled' ? settled[i].value : null;
      const currentPrice = quote?.currentPrice ?? null;
      const marketValue = currentPrice != null ? currentPrice * h.shares : null;
      const gain = marketValue != null ? marketValue - h.totalCost : null;
      const gainPercent = gain != null && h.totalCost > 0 ? (gain / h.totalCost) * 100 : null;
      return { ...h, currentPrice, marketValue, gain, gainPercent };
    });

    const investedCost = holdings.reduce((sum, h) => sum + h.totalCost, 0);
    const pricesComplete = holdings.every((h) => h.marketValue != null);
    // A holding with no live price is counted at cost, so the total is never understated
    const marketValue = holdings.reduce((sum, h) => sum + (h.marketValue ?? h.totalCost), 0);
    const totalValue = investor.cashBalance + marketValue;
    const totalReturn = totalValue - investor.startingBalance;

    res.json({
      cashBalance: investor.cashBalance,
      startingBalance: investor.startingBalance,
      holdings,
      watchlist: investor.watchlist || [],
      trades,
      summary: {
        investedCost,
        marketValue,
        gain: marketValue - investedCost,
        totalValue,
        totalReturn,
        totalReturnPercent: investor.startingBalance > 0 ? (totalReturn / investor.startingBalance) * 100 : 0,
        pricesComplete,
      },
    });
  } catch (err) {
    console.error('Portfolio error:', err);
    res.status(500).json({ error: 'Failed to load portfolio' });
  }
});

// POST /api/trades - Execute a BUY or SELL paper trade
router.post('/', requireRole('Investor'), async (req, res) => {
  try {
    const { symbol, side, quantity, shares } = req.body;
    const rawQty = quantity ?? shares;

    if (!symbol || !side) {
      return res.status(400).json({ error: 'Symbol and trade side are required.' });
    }

    const upperSymbol = symbol.trim().toUpperCase();
    const upperSide = side.trim().toUpperCase();

    if (upperSide !== 'BUY' && upperSide !== 'SELL') {
      return res.status(400).json({ error: 'Trade side must be BUY or SELL.' });
    }

    const parsedQty = Number(rawQty);
    if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
      return res.status(400).json({ error: 'Quantity must be a whole number greater than 0.' });
    }

    const investor = await Investor.findById(req.session.userId);
    if (!investor) {
      return res.status(404).json({ error: 'Investor profile not found.' });
    }

    const quote = await getQuote(upperSymbol);
    const currentPrice = quote?.currentPrice;

    if (!currentPrice || currentPrice <= 0) {
      return res.status(400).json({ error: `Unable to fetch valid price for ${upperSymbol}.` });
    }

    const total = Number((parsedQty * currentPrice).toFixed(2));

    if (upperSide === 'BUY') {
      if (investor.cashBalance < total) {
        return res.status(400).json({
          error: `Insufficient buying power. Needed $${total.toFixed(2)}, available $${investor.cashBalance.toFixed(2)}.`,
        });
      }
      investor.cashBalance = Number((investor.cashBalance - total).toFixed(2));
    } else {
      const existingTrades = await Trade.find({
        investor: req.session.userId,
        symbol: upperSymbol,
      });

      const ownedShares = existingTrades.reduce((sum, t) => {
        const q = t.quantity ?? 0;
        return t.side === 'BUY' ? sum + q : sum - q;
      }, 0);

      if (parsedQty > ownedShares) {
        return res.status(400).json({
          error: `Insufficient shares: you only own ${ownedShares} share${ownedShares === 1 ? '' : 's'} of ${upperSymbol}.`,
        });
      }

      investor.cashBalance = Number((investor.cashBalance + total).toFixed(2));
    }

    let stock = await Stock.findOne({ symbol: upperSymbol });
    if (!stock) {
      stock = await Stock.create({ symbol: upperSymbol, companyName: upperSymbol });
    }

    const trade = await Trade.create({
      investor: investor._id,
      stock: stock._id,
      symbol: upperSymbol,
      side: upperSide,
      quantity: parsedQty,
      priceAtExecution: currentPrice,
    });

    await investor.save();

    res.status(201).json({
      trade,
      cashBalance: investor.cashBalance,
    });
  } catch (err) {
    console.error('Trade execution error:', err);
    res.status(500).json({ error: err.message || 'Failed to execute trade.' });
  }
});

export default router;
