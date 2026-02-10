'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import type { IndustryConfig } from './types';
import { getIndustryConfig, getAvailableIndustries } from './registry';

type IndustryCode = string | null;

interface IndustryContextValue {
  industryCode: IndustryCode;
  setIndustryCode: (code: IndustryCode) => void;
  config: IndustryConfig;
  availableIndustries: IndustryConfig[];
}

const IndustryContext = createContext<IndustryContextValue | null>(null);

export function IndustryProvider({ children }: { children: React.ReactNode }) {
  const [industryCode, setIndustryCodeState] = useState<IndustryCode>(null);
  const config = getIndustryConfig(industryCode);
  const availableIndustries = getAvailableIndustries();

  const setIndustryCode = useCallback((code: IndustryCode) => {
    setIndustryCodeState(code);
  }, []);

  const value: IndustryContextValue = {
    industryCode,
    setIndustryCode,
    config,
    availableIndustries,
  };

  return (
    <IndustryContext.Provider value={value}>
      {children}
    </IndustryContext.Provider>
  );
}

export function useIndustry(): IndustryContextValue {
  const ctx = useContext(IndustryContext);
  if (!ctx) {
    throw new Error('useIndustry must be used within IndustryProvider');
  }
  return ctx;
}

export function useIndustryConfig(): IndustryConfig {
  return useIndustry().config;
}
