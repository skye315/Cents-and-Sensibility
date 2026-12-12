import express from 'express';
import { Writeup } from '../models/Writeup.js';
import { User, Investor } from '../models/User.js';
import { getCompanyProfileAndSyncStock } from '../services/finnhubService.js';
import { requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// GET /api/writeups (recent write-ups for the home feed; ?analyst=<id> filters to one analyst)
router.get('/', async (req, res) => {
    try {
        const filter = req.query.analyst ? { analyst: req.query.analyst } : {};
        const writeups = await Writeup.find(filter)
            .populate('analyst', 'username organization focusSectors')
            .sort({ createdAt: -1 })
            .limit(20);
        res.json(writeups);
    } catch (err) {
        if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid analyst id' });
        res.status(500).json({ error: err.message });
    }
});

// GET /api/writeups/public-profile/:userId (public /profile/:id view, no private data)
router.get('/public-profile/:userId', async (req, res) => {
    try {
        // Look up through the base User model first so we learn the role,
        // then use the matching discriminator model for role-specific fields.
        const base = await User.findById(req.params.userId).select('role');
        if (!base) return res.status(404).json({ error: 'User not found' });

        let user;
        let writeups = [];
        if (base.role === 'Investor') {
            // Money fields stay private; the watchlist is shown publicly.
            user = await Investor.findById(base._id)
                .select('-password -email -cashBalance -startingBalance')
                .populate('watchlist');
        } else {
            user = await User.findById(base._id).select('-password -email');
            writeups = await Writeup.find({ analyst: base._id }).sort({ createdAt: -1 });
        }

        res.json({ user, writeups });
    } catch (err) {
        if (err.name === 'CastError') return res.status(404).json({ error: 'User not found' });
        res.status(500).json({ error: err.message });
    }
});

// GET /api/writeups/:id (read a write-up; views count once per session and never for the author)
router.get('/:id', async (req, res) => {
    try {
        const existing = await Writeup.findById(req.params.id).select('analyst');
        if (!existing) return res.status(404).json({ error: 'Write-up not found' });

        const id = req.params.id;
        const viewed = req.session.viewedWriteups || [];
        const isAuthor = req.session.userId && existing.analyst.toString() === req.session.userId;

        const update = {};
        if (!isAuthor && !viewed.includes(id)) {
            update.$inc = { views: 1 };
            req.session.viewedWriteups = [...viewed, id].slice(-200);
        }

        const writeup = await Writeup.findByIdAndUpdate(id, update, { new: true })
            .populate('analyst', 'username organization bio focusSectors');
        res.json(writeup);
    } catch (err) {
        if (err.name === 'CastError') return res.status(404).json({ error: 'Write-up not found' });
        res.status(500).json({ error: err.message });
    }
});

// POST /api/writeups (analyst creates a write-up)
router.post('/', requireRole('Analyst'), async (req, res) => {
    try {
        const { symbol, title, stance, content } = req.body;
        if (!symbol || !title || !content) {
            return res.status(400).json({ error: 'Symbol, title, and content are required' });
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
        if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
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
            { new: true, runValidators: true }
        );
        if (!writeup) return res.status(404).json({ error: 'Write-up not found or unauthorized' });
        res.json(writeup);
    } catch (err) {
        if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/writeups/:id (analyst deletes own write-up)
router.delete('/:id', requireRole('Analyst'), async (req, res) => {
    try {
        const deleted = await Writeup.findOneAndDelete({
            _id: req.params.id,
            analyst: req.session.userId,
        });
        if (!deleted) return res.status(404).json({ error: 'Write-up not found or unauthorized' });
        res.json({ message: 'Write-up deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

export default router;
