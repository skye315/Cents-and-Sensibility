import express from "express";
import bcrypt from "bcryptjs"; 
import { User, Investor, Analyst } from "../models/User.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

// Strip password before returning user objects to the client
function stripPassword(userDoc) {
    const obj = userDoc.toObject();
    delete obj.password;
    return obj;
}

// POST /api/auth/register (Role selection at signup)
router.post('/register', async (req, res) => {
    try {
        const { username, password, email, role, focusSectors, bio, organization } = req.body;

        if (!username || !password || !email || !['Investor', 'Analyst'].includes(role)) {
            return res.status(400).json({ error: 'Username, password, email, and valid role are required '});
        }

        const existing = await User.findOne({ username: username.trim() });
        if (existing){
            return res.status(409).json({ error: 'Username is already taken' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        let newUser;
        if (role === 'Investor') {
            newUser = await Investor.create({
                username: username.trim(),
                password: hashedPassword,
                email: email.trim(),
            });
        } else {
            newUser = await Analyst.create({
                username: username.trim(),
                password: hashedPassword,
                email: email.trim(),
                focusSectors: Array.isArray(focusSectors) ? focusSectors : [],
                bio: bio || '',
                organization: organization || '',
            });
        }
        req.session.userId = newUser._id.toString();
        req.session.role = newUser.role;

        res.status(201).json(stripPassword(newUser));
    } catch (err) {
        res.status(500).json({ error: err.message});
    }
});

//POST /api/auth/login (works with username and password, no email needed)
router.post('/login', async (req, res) => {
    try{
        const { username, password } = req.body;
        if(!username || !password) {
            return res.status(400).json({ error: 'Username and password are required'});
        }

        const user = await User.findOne({ username: username.trim() });
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ error: 'Invalid username or password'});
        }

        req.session.userId = user._id.toString();
        req.session.role = user.role;

        res.json(stripPassword(user));
    } catch (err) {
        res.status(500).json({ error: err.message});
    }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) return res.status(500).json({ error: 'Failed to log out' });
        res.clearCookie('connect.sid');
        res.json({ message: 'Logged out' });
    });
});

// GET /api/auth/session (persistent session check on page reload)
router.get('/session', async (req, res)=> {
    try {
        if (!req.session?.userId) {
            return res.json({ user: null });
        }
        const user = await User.findById(req.session.userId);
        if (!user) {
            req.session.destroy(() => {});
            return res.json({ user: null });
        }
        if (user.role === 'Investor') {
            await user.populate('watchlist');
        }
        res.json({ user: stripPassword(user) });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/auth/profile (owner edits profile; username is blocked)
router.put('/profile', requireAuth, async (req, res) => {
    try{
        const { email, bio, organization, focusSectors } = req.body;
        const Model = req.session.role === 'Investor' ? Investor : Analyst;

        const updates = {};
        if (email !== undefined) updates.email = email.trim();
        if (req.session.role === 'Analyst') {
            if (bio !== undefined) updates.bio = bio;
            if (organization !== undefined) updates.organization = organization;
            if (Array.isArray(focusSectors)) updates.focusSectors = focusSectors;
        }

        const updated = await Model.findByIdAndUpdate(
            req.session.userId,
            { $set: updates },
            { new: true, runValidators: true }
        );

        res.json(stripPassword(updated));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

export default router;