import mongoose from 'mongoose';

const basicOptions = { // TODO: figure out what this is for ????
    discriminatorKey: 'role',
    collectionL : 'users',
    timestamps: true,
};

// Basic User Class
const userSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            immutable: true, // this ensures that the username cannot be changed once set
        },
        password: {type: String, required: true},
        email: {type: String, required: true, trim: true, lowercase: true},
    },
    basicOptions
);

export const User = mongoose.model('User', userSchema);

//Investor subclass
export const Investor = User.discriminator(
    'Investor',
    new mongoose.Schema(
        {
            startingBalance: {type: Number, default: 10000},
            cashBalance: {type: Number, default: 100000},
            watchList: [{type: mongoose.Schema.Types.ObjectId, ref: 'Stock'}], //Many-to-many
        })
);

//Analyst subclass
export const Analyst = User.discriminator(
    'Analyst',
    new mongoose.Schema(
        {
            focusSecotrs: [{ type: String, trim: true }],
            bio: { type: String, default: '' },
            organization: { type: String, default: '' }, //School or organization
        })
);