import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as tradeService from '../services/tradeService';
import { formatCurrency, formatPercent, formatQuantity, formatSigned } from '../utils/format';

const tone = (n) => (Number(n) >= 0 ? 'text-green' : 'text-red');

export default function Portfolio() {
    const [portfolio, setPortfolio] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let ignore = false;

        async function loadPortfolio() {
            try {
                const res = await tradeService.getPortfolio();
                if (!ignore) {
                    setPortfolio(res.data);
                    setError('');
                }
            } catch (err) {
                if (!ignore) {
                    setError(err.response?.data?.error || 'Failed to load portfolio');
                }
            } finally {
                if (!ignore) setLoading(false);
            }
        }
        loadPortfolio();
        return () => {
            ignore = true;
        };
    }, []);

    if (loading) return <div className="page-container"><p className="muted">Loading portfolio...</p></div>;
    if (error) return <div className="page-container"><div className="alert-error">{error}</div></div>;
    if (!portfolio) return null;

    const { summary } = portfolio;

    const allocation = [
        ...portfolio.holdings.map((h) => ({ label: h.symbol, value: h.marketValue ?? h.totalCost })),
        { label: 'Cash', value: portfolio.cashBalance },
    ]
        .filter((a) => a.value > 0)
        .map((a) => ({ ...a, percent: summary.totalValue > 0 ? (a.value / summary.totalValue) * 100 : 0 }))
        .sort((a, b) => b.value - a.value);

    return (
        <div className="page-container page-wide portfolio-page">
            <h1>My Portfolio</h1>

            <div className="stat-row">
                <div className="stat">
                    <span className="muted">Total value</span>
                    <h2>{formatCurrency(summary.totalValue)}</h2>
                    <span className={`stat-sub ${tone(summary.totalReturn)}`}>
                        {formatSigned(summary.totalReturn)} ({formatPercent(summary.totalReturnPercent)}) since you started
                    </span>
                </div>
                <div className="stat">
                    <span className="muted">Available cash</span>
                    <h2>{formatCurrency(portfolio.cashBalance)}</h2>
                    <span className="stat-sub muted">Started with {formatCurrency(portfolio.startingBalance)}</span>
                </div>
                <div className="stat">
                    <span className="muted">Invested</span>
                    <h2>{formatCurrency(summary.marketValue)}</h2>
                    <span className={`stat-sub ${tone(summary.gain)}`}>
                        {formatSigned(summary.gain)} vs. what you paid ({formatCurrency(summary.investedCost)})
                    </span>
                </div>
                <div className="stat">
                    <span className="muted">Positions</span>
                    <h2>{portfolio.holdings.length}</h2>
                </div>
            </div>

            {!summary.pricesComplete && (
                <p className="muted">
                    Some live prices are unavailable right now, so those holdings are counted at what you paid.
                </p>
            )}

            <div className="portfolio-grid">
                <div className="portfolio-main">
            <section className="section">
                <h2>Current Share Holdings</h2>
                {portfolio.holdings.length === 0 ? (
                    <p className="muted">
                        You do not own any shares yet. <Link to="/search">Search stocks</Link> to place your first trade!
                    </p>
                ) : (
                    <div className="table-wrap">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Symbol</th>
                                    <th className="num">Shares</th>
                                    <th className="num">Avg cost</th>
                                    <th className="num">Price</th>
                                    <th className="num">Value</th>
                                    <th className="num">Gain / loss</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {portfolio.holdings.map((h) => (
                                    <tr key={h.symbol}>
                                        <td>
                                            <Link to={`/details/${h.symbol}`} className="ticker-badge">
                                                {h.symbol}
                                            </Link>
                                        </td>
                                        <td className="num">{formatQuantity(h.shares)}</td>
                                        <td className="num">{formatCurrency(h.totalCost / h.shares)}</td>
                                        <td className="num">{formatCurrency(h.currentPrice)}</td>
                                        <td className="num">{formatCurrency(h.marketValue)}</td>
                                        <td className={`num ${h.gain != null ? tone(h.gain) : ''}`}>
                                            {h.gain != null ? (
                                                <>
                                                    {formatSigned(h.gain)}
                                                    <span className="cell-sub"> ({formatPercent(h.gainPercent)})</span>
                                                </>
                                            ) : (
                                                '—'
                                            )}
                                        </td>
                                        <td>
                                            <Link to={`/details/${h.symbol}`} className="btn-secondary">
                                                Trade
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section className="section">
                <h2>Trade History ({portfolio.trades.length})</h2>
                {portfolio.trades.length === 0 ? (
                    <p className="muted">No executed trades yet.</p>
                ) : (
                    <div className="table-wrap">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Side</th>
                                    <th>Symbol</th>
                                    <th className="num">Shares</th>
                                    <th className="num">Execution Price</th>
                                    <th className="num">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {portfolio.trades.map((t) => (
                                    <tr key={t._id}>
                                        <td>{new Date(t.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</td>
                                        <td className={t.side === 'BUY' ? 'text-green' : 'text-red'}>{t.side}</td>
                                        <td>
                                            <Link to={`/details/${t.symbol}`}>{t.symbol}</Link>
                                        </td>
                                        <td className="num">{formatQuantity(t.quantity)}</td>
                                        <td className="num">{formatCurrency(t.priceAtExecution)}</td>
                                        <td className="num">{formatCurrency((t.quantity ?? 0) * (t.priceAtExecution ?? 0))}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
                </div>
                <aside className="portfolio-side">
            <section className="section">
                <h2>Allocation</h2>
                {allocation.map((a) => (
                    <div key={a.label} className="alloc-row">
                        <div className="alloc-top">
                            <span>{a.label}</span>
                            <span className="num">{a.percent.toFixed(1)}%</span>
                        </div>
                        <div className="alloc-track" aria-hidden="true">
                            <div className="alloc-bar" style={{ width: `${Math.max(a.percent, 1)}%` }} />
                        </div>
                        <div className="muted">{formatCurrency(a.value)}</div>
                    </div>
                ))}
            </section>

            <section className="section">
                <h2>Watchlist ({portfolio.watchlist.length})</h2>
                {portfolio.watchlist.length === 0 ? (
                    <p className="muted">
                        No stocks in your watchlist yet. <Link to="/search">Find one to watch.</Link>
                    </p>
                ) : (
                    <div className="grid-cards">
                        {portfolio.watchlist.map((s) => (
                            <Link to={`/details/${s.symbol}`} key={s._id} className="card card-link">
                                <span className="ticker-badge">{s.symbol}</span>
                                <h3>{s.companyName}</h3>
                            </Link>
                        ))}
                    </div>
                )}
            </section>

                </aside>
            </div>
        </div>
    );
}
