import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer">
      <span>Cents &amp; Sensibility · Fortune favors the prepared.</span>
      <span>
        <Link to="/privacy">Privacy</Link> · Paper trading only. Not financial advice. Market data by Finnhub.
      </span>
    </footer>
  );
}
