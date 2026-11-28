import React, { useEffect, useMemo, useState } from 'react';
import { TrendingUp, TrendingDown, ListFilter } from 'lucide-react';
import {
  Card,
  Badge,
  Stat,
  Table,
  TableHeader,
  Th,
  Td,
  Tr,
  DateRangeFilter,
  DEFAULT_DATE_RANGE,
} from '../../../components/ui';
import {
  MonthlyTrendChart,
  CategoryBreakdown,
  TopExpensesList,
} from '../../../components/charts';
import { useAnalyticsStore } from '../../../stores/analyticsStore';
import { useExpenseStore } from '../../../stores/expenseStore';
import { formatCurrency, formatDate } from '../../../utils/format';
import {
  presetToRange,
  rangeContains,
  describeRange,
  type DateRangeValue,
  type DateRangePreset,
} from '../../../utils/dateRange';
import { useAnalyticsSync } from '../../../hooks/useAnalyticsSync';

const TREND_PRESETS: DateRangePreset[] = [
  'last-3-months',
  'last-6-months',
  'last-12-months',
  'year-to-date',
  'all-time',
  'custom',
];

const accentColor = (name: string) => {
  const palette = [
    'bg-violet-100 text-violet-700',
    'bg-sky-100 text-sky-700',
    'bg-emerald-100 text-emerald-700',
    'bg-amber-100 text-amber-700',
    'bg-rose-100 text-rose-700',
    'bg-pink-100 text-pink-700',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash + name.charCodeAt(i)) % palette.length;
  return palette[hash];
};

const trendMonths = (preset: DateRangePreset): number => {
  switch (preset) {
    case 'last-3-months':
      return 3;
    case 'last-6-months':
      return 6;
    case 'last-12-months':
      return 12;
    case 'year-to-date': {
      const d = new Date();
      return d.getMonth() + 1;
    }
    case 'all-time':
      return 24;
    default:
      return 6;
  }
};

export const Analytics: React.FC = () => {
  const [dateRange, setDateRange] = useState<DateRangeValue>(DEFAULT_DATE_RANGE);
  const { summary, monthlyTrend, categoriesData } = useAnalyticsStore();
  const { expenses, fetchExpenses } = useExpenseStore();

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const range = useMemo(
    () => presetToRange(dateRange.preset, dateRange.custom),
    [dateRange]
  );

  // Analytics sync — refetches on expenses/incomes/range change.
  useAnalyticsSync(range, { trendMonths: trendMonths(dateRange.preset) });

  const inRange = useMemo(() => {
    if (!range) return expenses;
    return expenses.filter((e) => rangeContains(range, e.date));
  }, [expenses, range]);

  // Totals for the selected range (same source as the dashboard), so both
  // pages agree. The trend chart below still shows month by month.
  const totalIncome =
    summary?.income ?? monthlyTrend.reduce((s, m) => s + m.income, 0);
  const totalExpenses =
    summary?.expenses ?? monthlyTrend.reduce((s, m) => s + m.expenses, 0);
  const monthsInRange = range
    ? (range.to.getFullYear() - range.from.getFullYear()) * 12 +
      (range.to.getMonth() - range.from.getMonth()) +
      1
    : Math.max(1, monthlyTrend.length);
  const savings = totalIncome - totalExpenses;
  const savingsRate =
    totalIncome > 0 ? ((savings / totalIncome) * 100).toFixed(1) : '—';

  const filteredCategories = useMemo(() => {
    return categoriesData
      .filter((c) => (c.amount ?? 0) > 0)
      .map((c) => ({
        name: c._id,
        paid: c.paid ?? 0,
        unpaid: c.unpaid ?? 0,
        total: c.amount,
        count: c.count ?? 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [categoriesData]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <Badge variant="violet">~/analytics</Badge>
          <h1 className="mono text-3xl font-bold text-zinc-900 tracking-tight mt-1">
            Analytics
          </h1>
          <p className="text-zinc-500 text-sm mt-1 mono">
            <span style={{ color: 'var(--accent)' }}>~</span> {describeRange(range, dateRange.preset)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <DateRangeFilter
            value={dateRange}
            onChange={setDateRange}
            presets={TREND_PRESETS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat
          label="income"
          value={formatCurrency(totalIncome)}
          hint="all sources combined"
          accent="emerald"
          icon={<TrendingUp size={16} />}
        />
        <Stat
          label="expenses"
          value={formatCurrency(totalExpenses)}
          hint={`avg ${formatCurrency(totalExpenses / Math.max(1, monthsInRange))}/mo`}
          accent="rose"
          icon={<TrendingDown size={16} />}
        />
        <Stat
          label="net savings"
          value={formatCurrency(savings)}
          hint={savings >= 0 ? 'in the green' : 'in the red'}
          accent={savings >= 0 ? 'violet' : 'amber'}
        />
        <Stat
          label="savings rate"
          value={`${savingsRate}%`}
          hint="of total income"
          accent="sky"
        />
      </div>

      <Card
        title="// income vs expenses · trend"
        subtitle="monthly aggregated"
        noPadding
      >
        <div className="p-4">
          <MonthlyTrendChart data={monthlyTrend} />
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Card
          title="// by category"
          subtitle={
            range
              ? `${filteredCategories.length} categories in range`
              : 'all categories'
          }
          className="lg:col-span-3"
        >
          <CategoryBreakdown
            data={filteredCategories.map((c) => ({
              name: c.name,
              paid: c.paid,
              unpaid: c.unpaid,
            }))}
            emptyText="// no categories in this range"
          />
        </Card>

        <Card title="// top spenders" subtitle="top 5" className="lg:col-span-2">
          <TopExpensesList
            data={(() => {
              const grouped = new Map<
                string,
                { description: string; category: string; paid: number; unpaid: number; amount: number }
              >();
              inRange.forEach((e) => {
                const cur = grouped.get(e.description) ?? {
                  description: e.description,
                  category: e.category,
                  paid: 0,
                  unpaid: 0,
                  amount: 0,
                };
                if (e.paid) cur.paid += e.amount;
                else cur.unpaid += e.amount;
                cur.amount = cur.paid + cur.unpaid;
                cur.category = e.category;
                grouped.set(e.description, cur);
              });
              return Array.from(grouped.values()).sort(
                (a, b) => b.amount - a.amount
              );
            })()}
            limit={5}
            emptyText="// no expenses in this range"
          />
        </Card>
      </div>

      <Card
        title="// transactions in range"
        subtitle={`${inRange.length} of ${expenses.length} total`}
        actions={
          <span className="pill pill-muted text-[10px]">
            <ListFilter size={10} /> sorted: newest first
          </span>
        }
        noPadding
      >
        {inRange.length === 0 ? (
          <div className="p-12 text-center mono text-xs text-zinc-400">
            <span style={{ color: 'var(--accent)' }}>{'/**'}</span> no transactions in
            this range <span style={{ color: 'var(--accent)' }}>{'**/'}</span>
          </div>
        ) : (
          <Table
            columns={[
              { width: '110px', align: 'left' },
              { width: 'auto', align: 'left' },
              { width: '140px', align: 'left' },
              { width: '260px', align: 'right' },
            ]}
          >
            <TableHeader>
              <Th>date</Th>
              <Th>description</Th>
              <Th>category</Th>
              <Th align="right">amount</Th>
            </TableHeader>
            <tbody>
              {inRange
                .slice()
                .sort(
                  (a, b) =>
                    new Date(b.date).getTime() - new Date(a.date).getTime()
                )
                .slice(0, 50)
                .map((e) => {
                  const id = e.id ?? e._id ?? '';
                  return (
                    <Tr key={id}>
                      <Td>
                        <span className="mono text-xs text-zinc-500 whitespace-nowrap">
                          {formatDate(e.date)}
                        </span>
                      </Td>
                      <Td truncate>
                        <span className="font-medium text-zinc-900">
                          {e.description}
                        </span>
                      </Td>
                      <Td>
                        <span className={`pill ${accentColor(e.category)}`}>
                          {e.category}
                        </span>
                      </Td>
                      <Td align="right">
                        <span className="font-semibold text-rose-600 tabular-nums whitespace-nowrap">
                          -{formatCurrency(e.amount)}
                        </span>
                      </Td>
                    </Tr>
                  );
                })}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
};
