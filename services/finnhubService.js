import { Stock } from '../models/Stock.js';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

//In-memory cache for stock data
const quoteCache = new Map();
const QUOTE_TTL_MS = 45 * 1000;

async function fetchFinnhub(endpoint, params = {}) {
    const url = new URL(`${FINNHUB_BASE_URL}${endpoint}`);
    url.searchParams.append('token', process.env.FINNHUB_API_KEY);
    Object.entries(params).forEach(([key, val]) => url.searchParams.set(key, val));

    const response = await fetch(url.toString());
    if (!response.ok) {
        throw new Error(`Finnhub API error (${response.status}) on ${endpoint}`);
    }
    return response.json();
}

// 1. Symbol Search (filters to standard common stocks so results stay clean)
export async function searchSymbols(query) {
    if (!query || !query.trim()) return[];
    const data = await fetchFinnhub ('/search', { q: query.trim() });
    return (data.result || [])
        .filter((item) => item.type === 'Common Stock' && !item.symbol.includes('.'))
        .slice(0, 15) // limit to 15 results
        .map((item) => ({
            symbol: item.symbol,
            description: item.description,
            type: item.type,
        }));
}

// 2. Cached Live Quote Retrieval (used by both details page and server-side trade execution)
export async function getQuote(symbol) {
    const ticker = symbol.toUpperCase().trim();
    const cached = quoteCache.get(ticker);
    
    if (cached && cached.expiresAt > Date.now()) {
        return cached.data;
    }

    const raw = await fetchFinnhub('/quote', { symbol: ticker });
    //Finnhub returns c: 0 if a symbol is invalid or doesn't exist
    if (!raw || raw.c === 0) {
        throw new Error(`No quote found for symbol: ${ticker}`);
    }

    const normalized = {
        symbol: ticker,
        currentPrice: raw.c,
        change: raw.d,
        percentChange: raw.dp,
        highPrice: raw.h,
        lowPrice: raw.l,
        openPrice: raw.o,
        previousClose: raw.pc,
        fetchedAt: new Date().toISOString(),
    };

    quoteCache.set(ticker, {
        data: normalized,
        expiresAt: Date.now() + QUOTE_TTL_MS,
    });
    return normalized;
}

// 3. Company Profile and Local MongoDB Stock Upsert
export async function getCompanyProfileAndSyncStock(symbol) {
    const ticker = symbol.toUpperCase().trim();
    const profile = await fetchFinnhub('/stock/profile2', { symbol: ticker });

    if (!profile || !profile.ticker) {
        throw new Error(`Company profile not found for: ${ticker}`);
    }

    //Upsert into the local Stock collection so watchlists, trades, and writeups have an objectId reference
    const localStock = await Stock.findOneAndUpdate(
        { symbol: ticker },
        {
            symbol: ticker,
            companyName: profile.name || ticker,
            exchange: profile.exchange || '',
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    return {
        localStock,
        profile: {
            symbol: ticker,
            name: profile.name,
            exchange: profile.exchange,
            industry: profile.finnhubIndustry,
            logo: profile.logo,
            website: profile.weburl,
            marketCap: profile.marketCapitalization,
        },
    };
}