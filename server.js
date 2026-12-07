import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import session from 'express-session';
import authRoutes from './routes/authRoutes.js';
import stockRoutes from './routes/stockRoutes.js';
import tradeRoutes from './routes/tradeRoutes.js';
import writeupRoutes from './routes/writeupRoutes.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(
    cors({
        origin: process.env.CLIENT_URL || 'http://localhost:5173', //TODO: why 5173 ??
        credentials: true,
    })
);
app.use(express.json());
app.use(
    session({
        secret: process.env.SESSION_SECRET || 'cents-andsensibility-dev-secret',
        resave: false,
        saveUninitialized: false, 
        cookie: {
            httpOnly: true,
            maxAge: 1000 * 60 * 60 * 24 * 7, //7 days
        },
    })
);

app.use('/api/auth', authRoutes);
app.use('/api/stocks', stockRoutes);
app.use('/api/trades', tradeRoutes);
app.use('/api/writeups', writeupRoutes);

mongoose.connect(process.env.MONGO_URI).then(() => {
    console.log('Connected to MongoDB');
    app.listen(PORT, () => console.log('Server running on http;//localhost:${PORT}'));
}).catch((err) => console.error('MongoDB connection error:', err));