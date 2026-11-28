import React from 'react';

interface StatProps {
  label: string;
  value: string;
  hint?: string;
  trend?: 'up' | 'down' | 'flat';
  icon?: React.ReactNode;
  accent?: 'violet' | 'emerald' | 'rose' | 'amber' | 'sky' | 'zinc';
}

const accentMap = {
  violet: { bar: 'bg-violet-500', text: 'text-violet-600', soft: 'bg-violet-50' },
  emerald: { bar: 'bg-emerald-500', text: 'text-emerald-600', soft: 'bg-emerald-50' },
  rose: { bar: 'bg-rose-500', text: 'text-rose-600', soft: 'bg-rose-50' },
  amber: { bar: 'bg-amber-500', text: 'text-amber-600', soft: 'bg-amber-50' },
  sky: { bar: 'bg-sky-500', text: 'text-sky-600', soft: 'bg-sky-50' },
  zinc: { bar: 'bg-zinc-500', text: 'text-zinc-600', soft: 'bg-zinc-100' },
};

const trendGlyph = { up: '↑', down: '↓', flat: '→' };

export const Stat: React.FC<StatProps> = ({
  label,
  value,
  hint,
  trend,
  icon,
  accent = 'violet',
}) => {
  const a = accentMap[accent];
  return (
    <div className="relative bg-white border border-zinc-200 rounded-lg p-4 overflow-hidden">
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${a.bar}`} />
      <div className="flex items-start justify-between gap-3 pl-2">
        <div className="flex-1 min-w-0">
          <div className="mono text-[10px] uppercase tracking-wider text-zinc-500 font-medium">
            {label}
          </div>
          <div className="mono text-2xl font-semibold text-zinc-900 mt-1 truncate tabular-nums">
            {value}
          </div>
          {hint && (
            <div className="mono text-[11px] text-zinc-500 mt-1">{hint}</div>
          )}
        </div>
        {icon && (
          <div className={`p-2 rounded-md ${a.soft} ${a.text}`}>{icon}</div>
        )}
      </div>
      {trend && (
        <div className="mono text-[11px] text-zinc-500 mt-2 pl-2 flex items-center gap-1">
          <span className={a.text}>{trendGlyph[trend]}</span>
          <span>vs last month</span>
        </div>
      )}
    </div>
  );
};
