import mongoose from 'mongoose';

const stockSchema = new mongoose.Schema(
    {
        symbol: { type: String, required: true, unique: true, uppercase: true, trim: true },
        companyName: { type: String, required: true },
        exchange: { type: String, default: ' '},
    },
    { timestamps: true }
);

export const Stock = mongoose.model('Stock', stockSchema);