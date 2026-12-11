import { useEffect, useState } from 'react';

export interface PersistedPeriod {
  year: number;
  month: number;
}

/**
 * Persist selected (year, month) in localStorage so navigating between tabs
 * never resets the user's chosen period back to a hardcoded date.
 */
export function usePersistedPeriod(storageKey: string): [
  PersistedPeriod,
  (next: Partial<PersistedPeriod>) => void,
] {
  const [period, setPeriodState] = useState<PersistedPeriod>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedPeriod>;
        if (
          typeof parsed.year === 'number' &&
          typeof parsed.month === 'number' &&
          parsed.month >= 1 &&
          parsed.month <= 12
        ) {
          return { year: parsed.year, month: parsed.month };
        }
      }
    } catch {
      // Ignore storage read errors and fall back to current date
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(period));
    } catch {
      // Ignore storage write errors
    }
  }, [storageKey, period]);

  function updatePeriod(next: Partial<PersistedPeriod>) {
    setPeriodState((prev) => ({ ...prev, ...next }));
  }

  return [period, updatePeriod];
}
