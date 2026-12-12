import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authContextObject';

export default function Navbar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <nav className="navbar">
        <div className="nav-brand">
          <Link to="/">Cents &amp; Sensibility</Link>
        </div>
        <div className="nav-links">
          <Link to="/">Home</Link>
          <Link to="/search">Search Stocks</Link>
          {user?.role === 'Investor' && <Link to="/portfolio">Portfolio</Link>}
          {user?.role === 'Analyst' && <Link to="/writeups/new">Write Research</Link>}
          {user ? (
            <>
            <Link to="/profile">
              {user.username} ({user.role})
            </Link>
            <button onClick={handleLogout} className="btn-secondary">
                Log Out
            </button>
            </>
          ) : (
            <>
            <Link to="/login">Log In</Link>
            <Link to="/register" className="btn-primary">
            Sign Up
            </Link>
            </>
          )}
        </div>
    </nav>
    );
}
