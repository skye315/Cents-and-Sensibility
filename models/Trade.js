import mongoose from 'mongoose';

const tradeSchema = new mongoose.Schema(
    {
        investor: { type: mongoose.Schema.Types.ObjectId, ref: 'Investor', required: true },
        stock: { type: mongoose.Schema.Types.ObjectId, ref: 'Stock', required: true },
        symbol: { type: String, required: true, uppercase: true },
        side: { type: String, enum: ['BUY', 'SELL'], required: true },
        quantity: { type: Number, required: true, min: 1 },
        priceAtExecution: { type: Number, required: true, min: 0 },
    },
    { timestamps: true }
);

export const Trade = mongoose.model('Trade', tradeSchema);
