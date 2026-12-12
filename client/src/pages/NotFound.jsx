import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="page-container">
      <h1>Page not found</h1>
      <p className="muted">We couldn't find that page.</p>
      <Link to="/" className="btn-primary">Back to Home</Link>
    </div>
  );
}
