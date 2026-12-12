import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import * as writeupService from '../services/writeupService';
import { useAuth } from '../context/authContextObject';

export default function WriteupEditor() {
    const { id } = useParams();
    const isEditing = Boolean(id);
    const [searchParams] = useSearchParams();
    const { user } = useAuth();
    const navigate = useNavigate();

    const [symbol, setSymbol] = useState(searchParams.get('symbol') || '');
    const [title, setTitle] = useState('');
    const [stance, setStance] = useState('BULLISH');
    const [content, setContent] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if(!isEditing) return;
        let ignore = false;

        async function loadExisting() {
            try {
                const res = await writeupService.getWriteup(id);
                if (!ignore) {
                    setSymbol(res.data.symbol);
                    setTitle(res.data.title);
                    setStance(res.data.stance || 'NEUTRAL');
                    setContent(res.data.content);
                }
            } catch (err) {
                if (!ignore) {
                    setError(err.response?.data?.error || 'Could not load write-up');
                }
            }
        }
        loadExisting();
        return () => {
            ignore = true;
        };
    }, [id, isEditing]);

    if (user?.role !== 'Analyst') {
        return (
            <div className="page-container">
                <div className="alert-error">Only Analyst accounts can create or edit research write-ups.</div>
            </div>
        );
    }
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try{
            if (isEditing) {
                await writeupService.updateWriteup(id, { title, stance, content });
                navigate(`/writeups/${id}`);
            } else {
                const res = await writeupService.createWriteup({
                    symbol: symbol.toUpperCase().trim(),
                    title,
                    stance,
                    content,
                });
                navigate(`/writeups/${res.data._id}`);
            }
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to save write-up');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="page-container">
            <Link to={isEditing ? `/writeups/${id}` : '/'} className="back-link">
                ← {isEditing ? 'Cancel and go back to the write-up' : 'Cancel and go home'}
            </Link>
            <div className="card panel editor-card">
                <h1>{isEditing ? `Edit Research (${symbol})` : `Publish New Research`}</h1>
                {error && <div className="alert-error">{error}</div>}
                <form onSubmit={handleSubmit} className="form-stack">
                {!isEditing && (
                <label>
                Stock Ticker Symbol
                <input
                  type="text"
                  placeholder="e.g., AAPL"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  required
                />
                </label>
                )}
                <label>
                    Headline / Title
                    <input 
                      type="text"
                      placeholder="e.g., AI Infrastructure Drives Q4"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    required
                />
                </label>
                <label>
                    Investment Stance
                    <select value={stance} onChange={(e) => setStance(e.target.value)}>
                        <option value="BULLISH">BULLISH</option>
                        <option value="NEUTRAL">NEUTRAL</option>
                        <option value="BEARISH">BEARISH</option>
                    </select>
                    </label>
                    <label>
                        Research Thesis &amp; Analysis
                        <textarea
                            rows="10"
                            placeholder="Write your thesis valuation catalysts and key risks..."
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                        required
                    />
                    </label>
                    <button type="submit" className="btn-primary" disabled={submitting}>
                        {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Write-up'}
                    </button>
                </form>
            </div>
        </div>
    );
}