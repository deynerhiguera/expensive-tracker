import React from 'react';
import { Target } from 'lucide-react';
import { formatCurrency } from '../../../utils/format';

interface RealNumberCardProps {
  income: number;
  expenses: number;
  // Loan installments due in the selected range that are still unpaid.
  // Paid installments are already recorded as expenses.
  installmentsDue: number;
  rangeLabel: string;
}

const Row: React.FC<{ label: string; value: number; sign?: string }> = ({
  label,
  value,
  sign = '',
}) => (
  <div className="flex items-baseline justify-between gap-6">
    <span className="text-zinc-500">
      {sign && <span className="text-zinc-400 mr-1">{sign}</span>}
      {label}
    </span>
    <span className="tabular-nums text-zinc-900 font-medium whitespace-nowrap">
      {formatCurrency(value)}
    </span>
  </div>
);

// "C" of the CASH method: what's really left after expenses and debts.
export const RealNumberCard: React.FC<RealNumberCardProps> = ({
  income,
  expenses,
  installmentsDue,
  rangeLabel,
}) => {
  const left = income - expenses - installmentsDue;
  const positive = left >= 0;
  const pct = income > 0 ? (left / income) * 100 : 0;

  const tone = positive
    ? { bar: 'bg-emerald-500', text: 'text-emerald-600', soft: 'bg-emerald-50 text-emerald-700' }
    : { bar: 'bg-rose-500', text: 'text-rose-600', soft: 'bg-rose-50 text-rose-700' };

  return (
    <div className="relative bg-white border border-zinc-200 rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${tone.bar}`} />
      <div className="pl-7 pr-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="mono text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
              left after debts
            </span>
            <span className="mono text-[10px] text-zinc-400">· {rangeLabel}</span>
          </div>
          <div className={`mono text-5xl font-bold tabular-nums tracking-tight mt-1.5 ${tone.text}`}>
            {formatCurrency(left)}
          </div>
          <span className={`inline-flex items-center gap-1 mono text-[11px] px-2 py-0.5 rounded mt-2 ${tone.soft}`}>
            <Target size={11} />
            {pct >= 0 ? '+' : ''}
            {pct.toFixed(1).replace('.', ',')}% of income
          </span>
        </div>
        <div className="mono text-xs space-y-1.5 md:min-w-[320px] md:border-l md:border-zinc-100 md:pl-6">
          <Row label="income" value={income} />
          <Row label="expenses" value={expenses} sign="−" />
          <Row label="installments still due" value={installmentsDue} sign="−" />
          <div className="border-t border-zinc-100 pt-1.5 flex items-baseline justify-between gap-6">
            <span className="text-zinc-700 font-semibold">= your real number</span>
            <span className={`tabular-nums font-semibold whitespace-nowrap ${tone.text}`}>
              {formatCurrency(left)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
