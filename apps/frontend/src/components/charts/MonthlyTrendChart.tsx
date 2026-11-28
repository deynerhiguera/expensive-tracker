import React from 'react';
import {
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';
import { formatCompact, formatCurrency } from '../../utils/format';

interface TrendPoint {
  month: string;
  income: number;
  expenses: number;
}

interface MonthlyTrendChartProps {
  data: TrendPoint[];
  height?: number;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-zinc-200 rounded-md shadow-md px-3 py-2 mono text-xs">
      <div className="text-zinc-500 mb-1">{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span
            className="dot"
            style={{ background: p.color, width: 8, height: 8 }}
          />
          <span className="text-zinc-600">{p.dataKey}:</span>
          <span className="font-semibold text-zinc-900">
            {formatCurrency(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
};

export const MonthlyTrendChart: React.FC<MonthlyTrendChartProps> = ({
  data,
  height = 260,
}) => {
  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-zinc-400 mono text-xs"
        style={{ height }}
      >
        // no data yet
      </div>
    );
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
        <XAxis
          dataKey="month"
          tick={{ fontSize: 10, fontFamily: 'JetBrains Mono', fill: '#71717a' }}
          tickLine={false}
          axisLine={{ stroke: '#e4e4e7' }}
        />
        <YAxis
          tick={{ fontSize: 10, fontFamily: 'JetBrains Mono', fill: '#71717a' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => `$${formatCompact(v)}`}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="income"
          stroke="#10b981"
          strokeWidth={2}
          fill="url(#incomeGrad)"
        />
        <Area
          type="monotone"
          dataKey="expenses"
          stroke="#f43f5e"
          strokeWidth={2}
          fill="url(#expenseGrad)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
};

interface MiniBarsProps {
  data: TrendPoint[];
}

export const MiniBars: React.FC<MiniBarsProps> = ({ data }) => {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expenses]));
  return (
    <div className="flex items-end gap-1.5 h-16">
      {data.slice(-6).map((d, i) => (
        <div key={i} className="flex-1 flex items-end gap-0.5 h-full">
          <div
            className="flex-1 bg-emerald-500 rounded-sm"
            style={{ height: `${(d.income / max) * 100}%`, minHeight: 2 }}
          />
          <div
            className="flex-1 bg-rose-500 rounded-sm"
            style={{ height: `${(d.expenses / max) * 100}%`, minHeight: 2 }}
          />
        </div>
      ))}
    </div>
  );
};
