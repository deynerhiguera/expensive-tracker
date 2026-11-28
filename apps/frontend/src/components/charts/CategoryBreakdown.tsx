import React from 'react';
import { formatCurrency } from '../../utils/format';

export interface CategoryBreakdownDatum {
  name: string;
  paid: number;
  unpaid: number;
}

interface CategoryBreakdownProps {
  data: CategoryBreakdownDatum[];
  showTotal?: boolean;
  emptyText?: string;
}

const accent = (name: string) => {
  const palette = [
    { bar: 'bg-violet-500',  soft: 'bg-violet-100 text-violet-700' },
    { bar: 'bg-sky-500',     soft: 'bg-sky-100 text-sky-700' },
    { bar: 'bg-emerald-500', soft: 'bg-emerald-100 text-emerald-700' },
    { bar: 'bg-amber-500',   soft: 'bg-amber-100 text-amber-700' },
    { bar: 'bg-rose-500',    soft: 'bg-rose-100 text-rose-700' },
    { bar: 'bg-pink-500',    soft: 'bg-pink-100 text-pink-700' },
    { bar: 'bg-indigo-500',  soft: 'bg-indigo-100 text-indigo-700' },
    { bar: 'bg-teal-500',    soft: 'bg-teal-100 text-teal-700' },
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash + name.charCodeAt(i)) % palette.length;
  return palette[hash];
};

export const CategoryBreakdown: React.FC<CategoryBreakdownProps> = ({
  data,
  showTotal = true,
  emptyText = '// no data yet',
}) => {
  const filtered = data.filter((d) => d.paid + d.unpaid > 0);
  if (filtered.length === 0) {
    return (
      <div className="py-12 text-center mono text-xs text-zinc-400">
        {emptyText}
      </div>
    );
  }

  const total = filtered.reduce((s, d) => s + d.paid + d.unpaid, 0);
  const paidTotal = filtered.reduce((s, d) => s + d.paid, 0);
  const unpaidTotal = filtered.reduce((s, d) => s + d.unpaid, 0);
  const sorted = [...filtered].sort(
    (a, b) => b.paid + b.unpaid - (a.paid + a.unpaid)
  );
  const maxAmount = sorted[0] ? sorted[0].paid + sorted[0].unpaid : 1;

  return (
    <div className="space-y-4">
      {showTotal && (
        <div className="flex items-baseline justify-between pb-3 border-b border-zinc-100">
          <div>
            <div className="mono text-[10px] uppercase tracking-wider text-zinc-500">
              total expenses
            </div>
            <div className="mono text-2xl font-semibold text-zinc-900 tabular-nums mt-0.5">
              {formatCurrency(total)}
            </div>
          </div>
          <div className="flex items-center gap-4 text-[11px] mono">
            <div className="flex items-center gap-1.5">
              <span
                className="dot"
                style={{ width: 8, height: 8, background: '#18181b' }}
              />
              <span className="text-zinc-700 tabular-nums">
                {formatCurrency(paidTotal)}
              </span>
              <span className="text-zinc-400">paid</span>
            </div>
            {unpaidTotal > 0 && (
              <div className="flex items-center gap-1.5">
                <span
                  className="dot"
                  style={{ width: 8, height: 8, background: '#fb7185' }}
                />
                <span className="text-rose-600 tabular-nums">
                  {formatCurrency(unpaidTotal)}
                </span>
                <span className="text-rose-400">unpaid</span>
              </div>
            )}
          </div>
        </div>
      )}

      <ul className="space-y-3">
        {sorted.map((cat, i) => {
          const catTotal = cat.paid + cat.unpaid;
          const paidPct = catTotal > 0 ? (cat.paid / catTotal) * 100 : 100;
          const unpaidPct = 100 - paidPct;
          const widthPct = (catTotal / maxAmount) * 100;
          const totalPct = total > 0 ? (catTotal / total) * 100 : 0;
          const a = accent(cat.name);

          return (
            <li key={cat.name} className="group">
              <div className="flex items-center gap-2 text-sm mono mb-1.5">
                <span className="text-zinc-400 text-[10px] tabular-nums w-5 shrink-0">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span
                  className={`pill ${a.soft} border text-[10px] capitalize`}
                >
                  {cat.name}
                </span>
                <span className="text-zinc-300 text-[10px] tabular-nums ml-1">
                  {totalPct.toFixed(1)}%
                </span>
                <span className="flex-1" />
                <span className="font-semibold text-zinc-900 tabular-nums whitespace-nowrap">
                  {formatCurrency(catTotal)}
                </span>
              </div>

              <div className="flex gap-0.5 ml-7">
                <div
                  className="h-2.5 bg-zinc-100 rounded overflow-hidden flex flex-1"
                  style={{ width: `${widthPct}%`, minWidth: 4 }}
                  aria-label={`${cat.name} breakdown`}
                >
                  <div
                    style={{ width: `${paidPct}%` }}
                    className={`${a.bar} h-full transition-all`}
                    title={`paid ${formatCurrency(cat.paid)}`}
                  />
                  {unpaidPct > 0 && (
                    <div
                      style={{ width: `${unpaidPct}%` }}
                      className="bg-rose-400 h-full transition-all"
                      title={`unpaid ${formatCurrency(cat.unpaid)}`}
                    />
                  )}
                </div>
                <div className="flex-1" />
              </div>

              <div className="flex items-center gap-3 mono text-[10px] mt-1 ml-7 text-zinc-500">
                <span className="flex items-center gap-1">
                  <span
                    className="dot"
                    style={{ width: 6, height: 6, background: '#18181b' }}
                  />
                  paid <span className="text-zinc-700">{formatCurrency(cat.paid)}</span>
                </span>
                {cat.unpaid > 0 && (
                  <span className="flex items-center gap-1 text-rose-600">
                    <span
                      className="dot"
                      style={{ width: 6, height: 6, background: '#fb7185' }}
                    />
                    unpaid{' '}
                    <span className="text-rose-700">{formatCurrency(cat.unpaid)}</span>
                    <span className="text-rose-500/70">
                      ({unpaidPct.toFixed(0)}%)
                    </span>
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
