import mongoose from 'mongoose';

const writeupSchema = new mongoose.Schema(
    {
        analyst: { type: mongoose.Schema.Types.ObjectId, ref: 'Analyst', required: true },
        stock: { type: mongoose.Schema.Types.ObjectId, ref: 'Stock', required: true },
        symbol: { type: String, required: true, uppercase: true },
        title: { type: String, required: true, trim: true},
        stance: { type: String, enum: ['Bullish', 'Bearish'], required: true }, //TODO: what dat mean ????
        content: { type: String, required: true },
        views: { type: Number, default: 0 },
    },
    { timestamps: true }
);

export const Writeup = mongoose.model('Writeup', writeupSchema);