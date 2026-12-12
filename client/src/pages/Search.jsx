import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as stockService from '../services/stockService';

export default function Search() {
    const [searchParams, setSearchParams] = useSearchParams();
    const criteria = searchParams.get('criteria') || '';
    const [query, setQuery] = useState(criteria);
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!criteria) {
            setResults([]);
            return;
        }
        let ignore = false;

        async function runSearch() {
            setLoading(true);
            setError('');
            try {
                const res = await stockService.searchStocks(criteria);
                if (!ignore) setResults(res.data);
            } catch (err) {
                if (!ignore) {
                    setResults([]);
                    setError(err.response?.data?.error || 'Search failed');
                }
            } finally {
                if (!ignore) setLoading(false);
            }
        }
        runSearch();
        return () => {
            ignore = true;
        };
    }, [criteria]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const trimmed = query.trim();
        if (!trimmed) return;
        setSearchParams({ criteria: trimmed });
    };

    return (
        <div className="page-container">
            <h1>Search Stocks</h1>
            <p className="muted">Look up US stocks by ticker symbol or company name.</p>
            <form onSubmit={handleSubmit} className="search-bar">
                <label className="search-field">
                    Ticker or company
                    <input
                      type="text"
                      placeholder="Search ticker or company (e.g., AAPL, Microsoft, TSLA)..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                </label>
                <button type="submit" className="btn-primary">
                    Search
                </button>
            </form>

            {error && <div className="alert-error">{error}</div>}
            {loading && <p className="muted">Searching...</p>}

            {!loading && criteria && results.length === 0 && !error && (
                <p className="muted">No matching symbols found for "{criteria}". Try a ticker like AAPL.</p>
            )}

            <div className="grid-cards">
                {results.map((item) => (
                    <Link to={`/details/${item.symbol}`} key={item.symbol} className="card card-link">
                        <div className="card-header">
                            <span className="ticker-badge">{item.symbol}</span>
                            <span className="muted">{item.writeupCount ?? 0} write-ups</span>
                        </div>
                        <h3>{item.description}</h3>
                        {item.type && <p className="muted">{item.type}</p>}
                    </Link>
                ))}
            </div>
        </div>
    );
}
