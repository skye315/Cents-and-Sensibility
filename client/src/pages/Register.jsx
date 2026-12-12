import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authContextObject';
import PasswordInput from '../components/PasswordInput';

export default function Register() {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState({
        username: '',
        email: '',
        password: '',
        role: 'Investor',
        organization: '',
        focusSectors: '',
        bio: '',
    });
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleChange = (e) => {
        setForm({...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            const payload = {
                username: form.username,
                email: form.email,
                password: form.password,
                role: form.role,
            };
            if (form.role === 'Analyst') {
                payload.organization = form.organization;
                payload.bio = form.bio;
                payload.focusSectors = form.focusSectors
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            }
            await register(payload);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.error || 'Registration failed');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="auth-container">
            <div className="card panel auth-card">
                <h2>Create Account</h2>
                <p className="muted">Choose your role to start trading or publishing research.</p>
                {error && <div className="alert-error">{error}</div>}
                <form onSubmit={handleSubmit} className="form-stack">
                  <label>
                    Account Role
                    <select name="role" value={form.role} onChange={handleChange}>
                        <option value="Investor">Investor (Paper Trading &amp; Watchlists)</option>
                        <option value="Analyst">Analyst (Publish Equity Research)</option>
                    </select>
                  </label>
                  <label>
                    Username
                    <input
                      type="text"
                      name="username"
                      placeholder="Pick a username (cannot be changed later)"
                      autoComplete="username"
                      value={form.username}
                      onChange={handleChange}
                      required
                    />
                  </label>
                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      value={form.email}
                      onChange={handleChange}
                      required
                    />
                  </label>
                  <label>
                    Password
                    <PasswordInput
                      value={form.password}
                      onChange={handleChange}
                      placeholder="Create a password"
                      autoComplete="new-password"
                    />
                  </label>

                  {form.role === 'Analyst' && (
                    <>
                      <label>
                        Organization (Optional)
                        <input
                          type="text"
                          name="organization"
                          placeholder="e.g., Northeastern Student Fund"
                          value={form.organization}
                          onChange={handleChange}
                        />
                      </label>
                      <label>
                        Focus Sectors (Optional)
                        <input
                          type="text"
                          name="focusSectors"
                          placeholder="e.g., Technology, Healthcare, Energy"
                          value={form.focusSectors}
                          onChange={handleChange}
                        />
                      </label>
                      <label>
                        Bio (Optional)
                        <textarea
                          name="bio"
                          rows="3"
                          placeholder="Brief summary of your research focus..."
                          value={form.bio}
                          onChange={handleChange}
                        />
                      </label>
                    </>
                )}
                <button type="submit" className="btn-primary" disabled={submitting}>
                    {submitting ? 'Creating account...' : 'Sign Up'}
                </button>
                </form>
                <p className="auth-footer">
                    Already have an account? <Link to="/login">Log In</Link>
                </p>
                </div>
        </div>
    );
}
