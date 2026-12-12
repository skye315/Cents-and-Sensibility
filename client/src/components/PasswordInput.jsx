import { useState } from 'react';


export default function PasswordInput({ value, onChange, name = 'password', placeholder = 'Enter your password', autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-row">
      <input
        type={visible ? 'text' : 'password'}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
      />
      <button
        type="button"
        className="btn-secondary password-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}
