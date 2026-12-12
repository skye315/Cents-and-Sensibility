import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as stockService from '../services/stockService';
import * as tradeService from '../services/tradeService';
import { useAuth } from '../context/authContextObject';
import { formatCurrency, formatDate, formatPercent, formatSigned } from '../utils/format';

export default function StockDetail() {
  const { symbol } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [side, setSide] = useState('BUY');
  const [quantity, setQuantity] = useState('1');
  const [tradeMsg, setTradeMsg] = useState('');
  const [tradeErr, setTradeErr] = useState('');
  const [submittingTrade, setSubmittingTrade] = useState(false);

  useEffect(() => {
    let ignore = false;

    async function loadStock() {
      setLoading(true);
      try {
        const res = await stockService.getStock(symbol);
        if (!ignore) {
          setData(res.data);
          setError('');
          setTradeMsg('');
          setTradeErr('');
        }
      } catch (err) {
        if (!ignore) {
          setData(null);
          setError(err.response?.data?.error || 'Could not load stock details');
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadStock();
    return () => {
      ignore = true;
    };
  }, [symbol]);

  const handleToggleWatch = async () => {
    try {
      const res = await stockService.toggleWatch(symbol);
      setData((prev) => ({
        ...prev,
        isWatching: res.data.isWatching,
        watcherCount: res.data.watcherCount,
      }));
    } catch (err) {
      setTradeErr(err.response?.data?.error || 'Failed to update watchlist');
    }
  };

  const handleTrade = async (e) => {
    e.preventDefault();
    setTradeMsg('');
    setTradeErr('');
    setSubmittingTrade(true);
    try {
      const res = await tradeService.placeTrade({
        symbol,
        side,
        quantity: Number(quantity),
      });
      const t = res.data.trade;
      setTradeMsg(
        `Executed ${t.side} ${t.quantity} ${t.symbol} @ ${formatCurrency(t.priceAtExecution)}. New cash balance: ${formatCurrency(res.data.cashBalance)}`
      );

      try {
        const fresh = await stockService.getStock(symbol);
        setData(fresh.data);
      } catch {
        // keep showing the previous numbers if the refresh fails
      }
    } catch (err) {
      setTradeErr(err.response?.data?.error || 'Trade execution failed');
    } finally {
      setSubmittingTrade(false);
    }
  };

  if (loading) return <div className="page-container"><p className="muted">Loading {symbol}...</p></div>;
  if (error) {
    return (
      <div className="page-container">
        <div className="alert-error">{error}</div>
        <Link to="/search" className="btn-secondary">Back to search</Link>
      </div>
    );
  }
  if (!data) return null;

  const { stock, profile, quote, writeups, watcherCount, isWatching, position } = data;
  const priceChange = quote.change ?? quote.currentPrice - quote.previousClose;
  const percentChange =
    quote.percentChange ?? (quote.previousClose ? (priceChange / quote.previousClose) * 100 : 0);
  const estTotal = quote.currentPrice * (Number(quantity) || 0);
  const owned = position?.shares || 0;
  const positionValue = owned * quote.currentPrice;
  const positionGain = positionValue - (position?.totalCost || 0);
  const positionGainPct = position?.totalCost > 0 ? (positionGain / position.totalCost) * 100 : 0;

  return (
    <div className="page-container">
      <Link to="/search" className="back-link">
        ← Back to search
      </Link>
      <div className="card stock-header-card">
        <div className="stock-title-row">
          <div>
            <span className="ticker-badge">{stock.symbol}</span>
            <h1>{profile?.name || stock.companyName}</h1>
            <p className="muted">
              {profile?.industry || 'Equity'} · {profile?.exchange || 'US Market'} · {watcherCount} watching
            </p>
          </div>
          <div className="price-box">
            <div className="current-price">{formatCurrency(quote.currentPrice)}</div>
            <div className={priceChange >= 0 ? 'text-green' : 'text-red'}>
              {formatSigned(priceChange)} ({formatPercent(percentChange)})
            </div>
          </div>
        </div>

        <div className="quote-grid">
          <div><strong>Open:</strong> {formatCurrency(quote.openPrice)}</div>
          <div><strong>High:</strong> {formatCurrency(quote.highPrice)}</div>
          <div><strong>Low:</strong> {formatCurrency(quote.lowPrice)}</div>
          <div><strong>Prev Close:</strong> {formatCurrency(quote.previousClose)}</div>
        </div>

        {user?.role === 'Investor' && position && (
          <div className="position-box">
            <div className="muted">Your position</div>
            {owned > 0 ? (
              <div className="position-line">
                <strong>
                  {owned} {owned === 1 ? 'share' : 'shares'}
                </strong>
                <span> · avg cost {formatCurrency(position.avgCost)}</span>
                <span> · worth {formatCurrency(positionValue)} </span>
                <span className={positionGain >= 0 ? 'text-green' : 'text-red'}>
                  {formatSigned(positionGain)} ({formatPercent(positionGainPct)})
                </span>
              </div>
            ) : (
              <div className="position-line">You do not own any {stock.symbol} yet.</div>
            )}
          </div>
        )}

        <div className="action-row">
          {user?.role === 'Investor' && (
            <button onClick={handleToggleWatch} className="btn-secondary">
              {isWatching ? '★ Remove from Watchlist' : '☆ Add to Watchlist'}
            </button>
          )}
          {user?.role === 'Analyst' && (
            <Link to={`/writeups/new?symbol=${stock.symbol}`} className="btn-primary">
              Write Research on {stock.symbol}
            </Link>
          )}
          {!user && (
            <p className="muted">
              <Link to="/login">Log in</Link> to trade or watch this stock.
            </p>
          )}
        </div>
      </div>

      {user?.role === 'Investor' && (
        <section className="section">
          <div className="card panel">
            <h2>Paper Trade {stock.symbol}</h2>
            {tradeMsg && <div className="alert-success">{tradeMsg}</div>}
            {tradeErr && <div className="alert-error">{tradeErr}</div>}
            {position && (
              <p className="muted">
                You own {owned} {owned === 1 ? 'share' : 'shares'} of {stock.symbol}.
              </p>
            )}
            <form onSubmit={handleTrade} className="trade-form">
              <label className="trade-field">
                Action
                <select value={side} onChange={(e) => setSide(e.target.value)}>
                  <option value="BUY">BUY</option>
                  <option value="SELL">SELL</option>
                </select>
              </label>
              <label className="trade-field">
                Shares
                <input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Number of shares"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                />
              </label>
              <span className="muted">Est. Total: {formatCurrency(estTotal)}</span>
              <button type="submit" className="btn-primary" disabled={submittingTrade}>
                {submittingTrade ? 'Executing...' : `Submit ${side}`}
              </button>
            </form>
          </div>
        </section>
      )}

      <section className="section">
        <h2>Analyst Write-ups for {stock.symbol} ({writeups.length})</h2>
        {writeups.length === 0 ? (
          <p className="muted">No analyst research published for {stock.symbol} yet.</p>
        ) : (
          <div className="writeup-list">
            {writeups.map((w) => (
              <div key={w._id} className="card writeup-card">
                <div className="card-header">
                  <span className={`stance-badge stance-${w.stance?.toLowerCase()}`}>{w.stance}</span>
                  <span className="muted">{formatDate(w.createdAt)} · {w.views} views</span>
                </div>
                <h3>
                  <Link to={`/writeups/${w._id}`}>{w.title}</Link>
                </h3>
                <p className="muted">
                  By{' '}
                  {w.analyst ? (
                    <Link to={`/profile/${w.analyst._id}`}>
                      {w.analyst.username}
                      {w.analyst.organization ? ` (${w.analyst.organization})` : ''}
                    </Link>
                  ) : (
                    'Analyst'
                  )}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
