import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as authService from '../services/authService';
import * as writeupService from '../services/writeupService';
import { useAuth } from '../context/authContextObject';
import { formatDate } from '../utils/format';

export default function Profile() {
    const { userId } = useParams();
    const { user: currentUser, setUser } = useAuth();

    const targetId = userId || currentUser?._id;

    const [profileData, setProfileData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [editing, setEditing] = useState(false);
    const [email, setEmail] = useState('');
    const [organization, setOrganization] = useState('');
    const [focusSectors, setFocusSectors] = useState('');
    const [bio, setBio] = useState('');
    const [saveMsg, setSaveMsg] = useState('');

    const isOwner = Boolean(currentUser && currentUser._id === targetId);

    useEffect(() => {
        if (!targetId) return;
        let ignore = false;

        async function loadProfile() {
            setLoading(true);
            try{
                const res = await writeupService.getPublicProfile(targetId);
                if (!ignore) {
                    setProfileData(res.data);
                    const u = res.data.user;
                    setOrganization(u.organization || '');
                    setFocusSectors((u.focusSectors || []).join(', '));
                    setBio(u.bio || '');
                    setError('');
                }
            } catch (err) {
                if(!ignore) {
                    setProfileData(null);
                    setError(err.response?.data?.error || 'User not found');
                }
            } finally {
                if (!ignore) setLoading(false);
            }
        }

        loadProfile();
        return () => {
            ignore = true;
        };
    }, [targetId]);

    useEffect(() => {
        setEmail(currentUser?.email || '');
    }, [currentUser?.email]);

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setSaveMsg('');
        setError('');
        try {
            const payload ={
                email,
                organization,
                bio,
                focusSectors: focusSectors
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
            };
            const res = await authService.updateProfile(payload);
            setUser(res.data);
            setProfileData((prev) => ({
                ...prev,
                user: { ...prev.user, organization: res.data.organization, bio: res.data.bio, focusSectors: res.data.focusSectors },
            }));
            setEditing(false);
            setSaveMsg('Profile updated.');
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to update profile');
        }
    };

    if (loading) return <div className="page-container"><p className="muted">Loading profile...</p></div>;
    if (error && !profileData) {
        return (
            <div className="page-container">
                <div className="alert-error">{error}</div>
                <Link to="/" className="btn-secondary">Back to Home</Link>
            </div>
        );
    }
    if (!profileData) return null;

    const { user: profileUser, writeups } = profileData;

    return (
        <div className="page-container">
            <div className="card panel">
                <div className="card-header">
                    <div>
                        <h1>{profileUser.username}</h1>
                        <span className="ticker-badge">{profileUser.role}</span>
                        {profileUser.organization && (
                            <span className="muted"> · {profileUser.organization}</span>
                        )}
                    </div>
                    {isOwner && (
                        <button onClick={() => setEditing(!editing)} className="btn-secondary">
                            {editing ? 'Cancel' : 'Edit Profile'}
                        </button>
                    )}
                </div>

                {saveMsg && <div className="alert-success">{saveMsg}</div>}
                {error && <div className="alert-error">{error}</div>}

                {!editing ? (
                    <div>
                    {isOwner && <p><strong>Email:</strong> {currentUser.email}</p>}
                    <p className="muted">Member since {formatDate(profileUser.createdAt)}</p>
                    {profileUser.role === 'Analyst' && (
                        <>
                        {profileUser.focusSectors?.length > 0 && (
                            <p>
                              <strong>Focus Sectors:</strong> {profileUser.focusSectors.join(', ')}
                            </p>
                        )}
                        {profileUser.bio && <p>{profileUser.bio}</p>}
                        </>
                    )}
                    </div>
                ) : (
                    <form onSubmit={handleSaveProfile} className="form-stack">
                    <label>
                      Username (cannot be changed)
                      <input type="text" value={profileUser.username} disabled readOnly />
                    </label>
                    <label>
                      Email
                      <input
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        />
                    </label>
                    {profileUser.role === 'Analyst' && (
                        <>
                        <label>
                        Organization
                        <input
                          type="text"
                          placeholder="e.g., Northeastern Student Fund"
                          value={organization}
                          onChange={(e) => setOrganization(e.target.value)}
                        />
                        </label>
                        <label>
                        Focus Sectors
                        <input
                          type="text"
                          placeholder="e.g., Technology, Healthcare"
                          value={focusSectors}
                          onChange={(e) => setFocusSectors(e.target.value)}
                        />
                        </label>
                        <label>
                        Bio
                        <textarea
                          rows="3"
                          placeholder="Brief summary of your research focus..."
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                        />
                        </label>
                        </>
                    )}
                    <button type="submit" className="btn-primary">
                    Save Profile
                    </button>
                    </form>
                )}
            </div>

            {profileUser.role === 'Investor' && (
                <section className="section">
                    <h2>Watchlist ({profileUser.watchlist?.length || 0})</h2>
                    {!profileUser.watchlist?.length ? (
                        <p className="muted">
                            {isOwner ? (
                                <>Nothing on your watchlist yet. <Link to="/search">Find a stock to watch.</Link></>
                            ) : (
                                'Not watching any stocks yet.'
                            )}
                        </p>
                    ) : (
                        <div className="grid-cards">
                            {profileUser.watchlist.map((s) => (
                                <Link to={`/details/${s.symbol}`} key={s._id} className="card card-link">
                                    <span className="ticker-badge">{s.symbol}</span>
                                    <h3>{s.companyName}</h3>
                                </Link>
                            ))}
                        </div>
                    )}
                    {isOwner && (
                        <p><Link to="/portfolio" className="btn-secondary">View my portfolio</Link></p>
                    )}
                </section>
            )}

            {profileUser.role === 'Analyst' && (
                <section className="section">
                    <h2>Published Research ({writeups.length})</h2>
                    {writeups.length === 0 ? (
                        <p className="muted">
                            No write-ups published yet.{' '}
                            {isOwner && <Link to="/writeups/new">Write your first one.</Link>}
                        </p>
                    ) : (
                        <div className="writeup-list">
                            {writeups.map((w) => (
                                <div key={w._id} className="card writeup-card">
                                    <div className="card-header">
                                        <div>
                                            <Link to={`/details/${w.symbol}`} className="ticker-badge">
                                            {w.symbol}
                                            </Link>
                                            <span className={`stance-badge stance-${w.stance?.toLowerCase()}`}>
                                                {w.stance}
                                            </span>
                                        </div>
                                        <span className="muted">
                                            {formatDate(w.createdAt)} · {w.views} views
                                        </span>
                                    </div>
                                    <h3>
                                        <Link to={`/writeups/${w._id}`}>{w.title}</Link>
                                    </h3>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}
