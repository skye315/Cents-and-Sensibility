import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as stockService from '../services/stockService';
import * as tradeService from '../services/tradeService';
import * as writeupService from '../services/writeupService';
import { useAuth } from '../context/authContextObject';
import { formatCurrency, formatDate, formatPercent } from '../utils/format';

const titleCase = (s = '') => s.charAt(0) + s.slice(1).toLowerCase();


function relation(item, kind) {
  if (kind === 'investor') {
    if (item.shares > 0 && item.watching) return `You own ${item.shares} · Watching`;
    if (item.shares > 0) return `You own ${item.shares}`;
    return 'On your watchlist';
  }
  if (kind === 'analyst') return 'Covered in your write-ups';
  return `${item.watcherCount} ${item.watcherCount === 1 ? 'person' : 'people'} watching`;
}

function moveClass(pct) {
  const n = Number(pct);
  if (!Number.isFinite(n) || n === 0) return 'flat';
  return n > 0 ? 'up' : 'down';
}

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const [updates, setUpdates] = useState({ kind: 'public', items: [] });
  const [asOf, setAsOf] = useState('');
  const [trending, setTrending] = useState([]);
  const [writeups, setWriteups] = useState([]);
  const [portfolio, setPortfolio] = useState(null);
  const [updatesLoading, setUpdatesLoading] = useState(true);
  const [loading, setLoading] = useState(true);

  const userId = user?._id;
  const role = user?.role;

  useEffect(() => {
    let ignore = false;

    async function loadHomeFeed() {
      try {
        const [trendingRes, writeupsRes] = await Promise.all([
          stockService.getTrending(),
          writeupService.listWriteups(),
        ]);
        if (!ignore) {
          setTrending(trendingRes.data);
          setWriteups(writeupsRes.data);
        }
      } catch (err) {
        console.error('Failed to load home feed:', err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadHomeFeed();
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    let ignore = false;
    setUpdatesLoading(true);

    stockService.getUpdates()
      .then((res) => {
        if (ignore) return;
        setUpdates(res.data);
        setAsOf(new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }));
      })
      .catch((err) => {
        console.error('Failed to load updates:', err);
        if (!ignore) setUpdates({ kind: 'public', items: [] });
      })
      .finally(() => {
        if (!ignore) setUpdatesLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [userId, authLoading]);

  useEffect(() => {
    if (!userId || role !== 'Investor') {
      setPortfolio(null);
      return;
    }
    let ignore = false;
    tradeService.getPortfolio()
      .then((res) => {
        if (!ignore) setPortfolio(res.data);
      })
      .catch((err) => console.error('Failed to load portfolio summary:', err));
    return () => {
      ignore = true;
    };
  }, [userId, role]);

  const myWriteups = role === 'Analyst' ? writeups.filter((w) => w.analyst?._id === userId) : [];
  const myViews = myWriteups.reduce((sum, w) => sum + (w.views || 0), 0);

  const stats =
    role === 'Investor' && portfolio
      ? [
          ['Portfolio value', formatCurrency(portfolio.summary.totalValue)],
          ['Cash', formatCurrency(portfolio.cashBalance)],
          ['Positions', portfolio.holdings.length],
          ['Watching', portfolio.watchlist.length],
        ]
      : role === 'Analyst'
        ? [
            ['Write-ups', myWriteups.length],
            ['Views', myViews],
          ]
        : [];

  const emptyMessage =
    updates.kind === 'investor' ? (
      <>
        Nothing to track yet. <Link to="/search">Watch a stock</Link> or make a paper trade and you will see
        how it is moving here.
      </>
    ) : updates.kind === 'analyst' ? (
      <>
        Publish a write-up and the stock you cover will show up here.{' '}
        <Link to="/writeups/new">Write research</Link>
      </>
    ) : (
      <>Market data is not available right now.</>
    );

  return (
    <div className="page-container page-wide">
      <div className="home-grid">
        <div className="home-left">
          <div className="home-kicker">Fortune favors the prepared</div>
          {user ? (
            <h1 className="home-hello">
              Welcome back,
              <br />
              {user.username}
            </h1>
          ) : (
            <>
              <h1 className="home-hello">Cents &amp; Sensibility</h1>
              <p className="home-intro">
                Practice investing with paper money, and learn from analysts who show their work.
              </p>
            </>
          )}

          {stats.length > 0 && (
            <div className="home-stats">
              {stats.map(([label, value]) => (
                <div key={label}>
                  <div className="home-stat-label">{label}</div>
                  <div className="home-stat-value">{value}</div>
                </div>
              ))}
            </div>
          )}

          <div className="home-buttons">
            <Link to="/search" className="btn-primary">
              Explore Stocks
            </Link>
            {role === 'Investor' && (
              <Link to="/portfolio" className="btn-primary">
                View Portfolio
              </Link>
            )}
            {role === 'Analyst' && (
              <Link to="/writeups/new" className="btn-primary">
                Write Research
              </Link>
            )}
            {!user && (
              <Link to="/register" className="btn-primary">
                Create Account
              </Link>
            )}
          </div>

          <div className="home-section">
            <div className="home-section-label">New from analysts</div>
            {loading ? (
              <p className="muted">Loading...</p>
            ) : writeups.length === 0 ? (
              <p className="muted">No research write-ups published yet.</p>
            ) : (
              writeups.slice(0, 3).map((w) => (
                <Link key={w._id} to={`/writeups/${w._id}`} className="feed-row">
                  <div>
                    <div className="feed-title">
                      {w.symbol}: {w.title}
                    </div>
                    <div className="feed-meta">
                      {w.analyst?.username || 'An analyst'} ·{' '}
                      <span className={`stance-badge stance-${w.stance?.toLowerCase()}`}>{titleCase(w.stance)}</span>
                    </div>
                  </div>
                  <span className="feed-date">{formatDate(w.createdAt)}</span>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="updates-panel">
          <div className="updates-head">
            <h2>{user ? 'Latest Updates' : 'Trending Today'}</h2>
            {asOf && <span className="updates-asof">Prices as of {asOf}</span>}
          </div>
          {updatesLoading ? (
            <p className="updates-empty">Loading updates...</p>
          ) : updates.items.length === 0 ? (
            <p className="updates-empty">{emptyMessage}</p>
          ) : (
            updates.items.map((item) => (
              <Link key={item.symbol} to={`/details/${item.symbol}`} className="update-row">
                <div>
                  <div className="update-ticker">{item.symbol}</div>
                  <div className="update-sub">
                    {item.companyName} · {relation(item, updates.kind)}
                  </div>
                </div>
                <div className="update-right">
                  <div className={`update-pct ${moveClass(item.percentChange)}`}>
                    {formatPercent(item.percentChange)}
                  </div>
                  <div className="update-sub">{formatCurrency(item.currentPrice)}</div>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>

      {user && !loading && trending.length > 0 && (
        <section className="section section-center">
          <h2>Trending Watched Stocks</h2>
          {trending.map((item) => (
            <Link key={item._id} to={`/details/${item.symbol}`} className="feed-row">
              <span>
                <span className="ticker-badge">{item.symbol}</span>
                <span>{item.companyName}</span>
              </span>
              <span className="feed-date">{item.watcherCount} watching</span>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
