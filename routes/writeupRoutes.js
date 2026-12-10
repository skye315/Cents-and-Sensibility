import express from 'express';
import { Writeup } from '../models/Writeup.js';
import { User, Investor } from '../models/User.js';
import { getCompanyProfileAndSyncStock } from '../services/finnhubService.js';
import { requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// GET /api/writeups (recent write-ups from home feed)
router.get('/', async (req, res) => {
    try {
        const filter = req.query.analyst ? { analyst: req.query.analyst } : {};
        const writeups = await Writeup.find(filter)
        .populate('analyst', 'username organization focusSectors')
        .sort({ createdAt: -1 })
        .limit(20);
    res.json(writeups);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/writeups/public-profile/:userId (public /profile/:id view without private email)
router.get('/public-profile/:userId', async (req, res) => {
    try {
        const user = await User.findById(req.params.userId)
            .select('-password -email')
            .populate('watchlist');
        if (!user) return res.status(404).json({ error: 'User not found' });

        const writeups = user.role === 'Analyst' ? await Writeup.find({ analyst: user._id }).sort({ createdAt: -1 })
            : [];

            res.json({ user, writeups });
    }catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/writeups/:id (reads a write-up and increments views)
router.get('/:id', async (req, res) => {
    try {
        const writeup = await Writeup.findByIdAndUpdate(
            req.params.id,
            { $inc: { views: 1 } },
            { new: true }
        ).populate('analyst', 'username organization bio focusSectors');

        if (!writeup) return res.status(404).json({ error: 'Write-up not found' });
        res.json(writeup);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/writeups (analyst creates a write-up)
router.post('/', requireRole('Analyst'), async (req, res) => {
    try {
        const { symbol, title, stance, content } = req.body;
        if (!symbol || !title || !content ) {
            return res.status(400).json({ error: `Symbol, title, and content are required` });
        }

        const { localStock } = await getCompanyProfileAndSyncStock(symbol);
        const writeup = await Writeup.create({
            analyst: req.session.userId,
            stock: localStock._id,
            symbol: localStock.symbol,
            title: title.trim(),
            stance: stance || 'NEUTRAL',
            content,
        });

        res.status(201).json(writeup);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/writeups/:id (analyst edits own write-up)
router.put('/:id', requireRole('Analyst'), async (req, res) => {
    try {
        const { title, stance, content } = req.body;
        const writeup = await Writeup.findOneAndUpdate(
            { _id: req.params.id, analyst: req.session.userId },
            { $set: { title, stance, content } },
            { new: true, runValidators: true}
        );
        if (!writeup) return res.status(404).json({ error: 'Write-up not found or unauthorized' });
        res.json(writeup);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


export default router;