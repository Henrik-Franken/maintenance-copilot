'use client';

import { useState, useEffect } from 'react';

const LOGO_STORAGE_KEY = 'company_logo_selection';

export default function CompanyLogo() {
  const [isDTC, setIsDTC] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(LOGO_STORAGE_KEY);
      if (saved === 'tsi') setIsDTC(false);
      else setIsDTC(true);
    }
  }, []);

  const toggleLogo = () => {
    const newValue = !isDTC;
    setIsDTC(newValue);
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOGO_STORAGE_KEY, newValue ? 'dtc' : 'tsi');
    }
  };

  return (
    <div className="cursor-pointer flex items-center" onClick={toggleLogo}>
      <img
        src={isDTC ? '/logos/dtc-logo.png' : '/logos/tsi-logo.png'}
        alt={isDTC ? 'DTC Logo' : 'TSI Logo'}
        width={240}
        height={80}
        className="object-contain block"
      />
    </div>
  );
}
