import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as writeupService from '../services/writeupService';
import { useAuth } from '../context/authContextObject';
import { formatDate } from '../utils/format';

export default function WriteupDetail() {
    const { id } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [writeup, setWriteup] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        let ignore = false;

        async function loadWriteup() {
            try{
                const res = await writeupService.getWriteup(id);
                if (!ignore) {
                    setWriteup(res.data);
                    setError('');
                }
            } catch (err) {
                if (!ignore) {
                    setError(err.response?.data?.error || 'Write-up not found');
                }
            } finally {
                if (!ignore) setLoading(false);
            }
        }
        loadWriteup();
        return () => {
            ignore = true;
        };
    }, [id]);

    const handleDelete = async () => {
        if (!window.confirm('Delete this write-up? This cannot be undone.')) return;
        setDeleting(true);
        try {
            await writeupService.deleteWriteup(id);
            navigate(`/profile/${user._id}`);
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to delete write-up');
            setDeleting(false);
        }
    };

    if (loading) return <div className="page-container"><p className="muted">Loading article...</p></div>;
    if (error && !writeup) {
        return (
            <div className="page-container">
                <div className="alert-error">{error}</div>
                <Link to="/" className="btn-secondary">Back to Home</Link>
            </div>
        );
    }
    if (!writeup) return null;

    const isOwner = user && writeup.analyst && user._id === writeup.analyst._id;

    return (
        <div className="page-container">
            <Link to={`/details/${writeup.symbol}`} className="back-link">
                ← Back to {writeup.symbol}
            </Link>
            <article className="card panel article-card">
                {error && <div className="alert-error">{error}</div>}
                <div className="card-header">
                    <div>
                        <Link to={`/details/${writeup.symbol}`} className="ticker-badge">
                        {writeup.symbol}
                        </Link>
                        <span className={`stance-badge stance-${writeup.stance?.toLowerCase()}`}>
                            {writeup.stance}
                        </span>
                    </div>
                    <span className="muted">
                        {formatDate(writeup.createdAt)} · {writeup.views} views
                    </span>
                </div>

                <h1>{writeup.title}</h1>

                {writeup.analyst && (
                    <div className="author-box">
                        <strong>Author:</strong>{' '}
                        <Link to={`/profile/${writeup.analyst._id}`}>{writeup.analyst.username}</Link>
                        {writeup.analyst.organization && ` · ${writeup.analyst.organization}`}
                        {writeup.analyst.bio && <p className="muted">{writeup.analyst.bio}</p>}
                    </div>
                )}

                <div className="article-body">
                    {writeup.content.split('\n').map((para, idx) => (
                        <p key={idx}>{para}</p>
                    ))}
                </div>

                {isOwner && (
                    <div className="action-row">
                        <Link to={`/writeups/${writeup._id}/edit`} className="btn-primary">
                        Edit Write-Up
                        </Link>
                        <button type="button" onClick={handleDelete} className="btn-danger" disabled={deleting}>
                            {deleting ? 'Deleting...' : 'Delete Write-Up'}
                        </button>
                    </div>
                )}
            </article>
        </div>
    );
}
