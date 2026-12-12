import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authContextObject';
import PasswordInput from '../components/PasswordInput';

export default function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            await login(username, password);
            navigate(location.state?.from || '/', { replace: true });
        } catch (err) {
            setError(err.response?.data?.error || 'Login failed');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="auth-container">
            <div className="card panel auth-card">
                <h2>Log In</h2>
                <p className="muted">Welcome back to Cents &amp; Sensibility.</p>
                {location.state?.from && (
                    <div className="alert-error">Please log in to view that page.</div>
                )}
                {error && <div className="alert-error">{error}</div>}
                <form onSubmit={handleSubmit} className="form-stack">
                    <label>
                        Username
                        <input
                          type="text"
                          placeholder="Your username"
                          autoComplete="username"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          required
                        />
                    </label>
                    <label>
                        Password
                        <PasswordInput
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete="current-password"
                        />
                    </label>
                    <button type="submit" className="btn-primary" disabled={submitting}>
                        {submitting ? 'Logging in...' : 'Log In'}
                    </button>
                </form>
                <p className="auth-footer">
                    Need an account? <Link to="/register">Sign Up</Link>
                </p>
            </div>
        </div>
    );
}
