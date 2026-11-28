import { DEFAULT_COP_PER_USD } from '../config/app';
import { usePreferencesStore } from '../stores/preferencesStore';

const COP_FORMATTER = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const PLAIN_FORMATTER = new Intl.NumberFormat('es-CO', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const USD_FORMATTER = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

// Amounts are always stored in COP; USD mode converts them for display only,
// using the rate set in Settings.
const toDisplayAmount = (copAmount: number) => {
  const { currency, copPerUsd } = usePreferencesStore.getState();
  const isUsd = currency === 'USD';
  const value = isUsd
    ? Math.round(copAmount / (copPerUsd ?? DEFAULT_COP_PER_USD))
    : copAmount;
  return { isUsd, value };
};

// COP mode: "$ 1.250.000" · USD mode: "$ 343"
export const formatCurrency = (copAmount: number): string => {
  const { isUsd, value } = toDisplayAmount(copAmount);
  if (!isUsd) return COP_FORMATTER.format(value);
  return `${value < 0 ? '-' : ''}$ ${USD_FORMATTER.format(Math.abs(value))}`;
};

// For tight spaces: 711333 → "711k". Small values stay whole.
export const formatCompact = (copAmount: number): string => {
  const { isUsd, value } = toDisplayAmount(copAmount);
  const abs = Math.abs(value);
  if (abs < 1000) return String(Math.round(value));
  const decimals = isUsd && abs < 10000 ? 1 : 0;
  return `${Number((value / 1000).toFixed(decimals))}k`;
};

export const formatNumber = (amount: number): string =>
  PLAIN_FORMATTER.format(amount);

export const formatDate = (date: string | Date): string =>
  new Date(date).toLocaleDateString('en-US', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

export const formatAmountInput = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return formatNumber(parseInt(digits, 10));
};

export const parseAmountInput = (formatted: string): number => {
  const digits = formatted.replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
};
