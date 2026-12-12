import { useState } from 'react';
import { Link } from 'react-router-dom';

const KEY = 'cs-privacy-accepted';

function alreadyAccepted() {
  try {
    return localStorage.getItem(KEY) === 'yes';
  } catch {
    return false;
  }
}

export default function PrivacyBanner() {
  const [show, setShow] = useState(() => !alreadyAccepted());
  if (!show) return null;

  const accept = () => {
    try {
      localStorage.setItem(KEY, 'yes');
    } catch {
      // storage blocked: the banner just shows again next visit
    }
    setShow(false);
  };

  return (
    <div className="privacy-banner" role="dialog" aria-label="Privacy notice">
      <p>
        Cents &amp; Sensibility uses a session cookie to keep you logged in and stores your paper
        trades and watchlist. We never use real money. Read our <Link to="/privacy">privacy policy</Link>.
      </p>
      <button type="button" className="btn-primary" onClick={accept}>
        Got it
      </button>
    </div>
  );
}
