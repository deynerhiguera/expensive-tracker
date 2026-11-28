import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  TrendingDown,
  DollarSign,
  TrendingUp,
  Plus,
  Code2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Stat,
  Card,
  Button,
  Badge,
  Table,
  TableHeader,
  Th,
  Td,
  Tr,
  DateRangeFilter,
  DEFAULT_DATE_RANGE,
} from '../../../components/ui';
import { MiniBars } from '../../../components/charts';
import { PendingQueue } from '../components/PendingQueue';
import { RealNumberCard } from '../components/RealNumberCard';
import { YearlyBills } from '../components/YearlyBills';
import { CheckInStreak } from '../components/CheckInStreak';
import { useDebtsStore } from '../../../stores/debtsStore';
import { AddExpenseModal } from '../../../components/modals/AddExpenseModal';
import { useAnalyticsStore } from '../../../stores/analyticsStore';
import { useExpenseStore } from '../../../stores/expenseStore';
import { formatCompact, formatCurrency, formatDate } from '../../../utils/format';
import {
  presetToRange,
  rangeContains,
  describeRange,
  type DateRangeValue,
} from '../../../utils/dateRange';
import { useAnalyticsSync } from '../../../hooks/useAnalyticsSync';

// ─────────────────────────────────────────────────────────────────────────
// View types
// ─────────────────────────────────────────────────────────────────────────

type View = 'expenses' | 'debts' | 'trend' | 'balance';

interface DebtItem {
  name: string;
  total: number;
  paid: number;
  dueDate: string;
}

interface BalancePoint {
  date: string;
  balance: number;
}

const accentColor = (name: string) => {
  const palette = [
    'bg-violet-100 text-violet-700',
    'bg-sky-100 text-sky-700',
    'bg-emerald-100 text-emerald-700',
    'bg-amber-100 text-amber-700',
    'bg-rose-100 text-rose-700',
    'bg-pink-100 text-pink-700',
    'bg-indigo-100 text-indigo-700',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash + name.charCodeAt(i)) % palette.length;
  return palette[hash];
};

// Parse "YYYY-MM" or "YYYY-MM-DD" as a LOCAL date. `new Date(str)` treats
// these as UTC midnight, which in negative-offset timezones (e.g. Colombia,
// UTC-5) rolls the date back a day — shifting every month label one month
// earlier. Building the Date from parts keeps it anchored to local time.
const parseLocalDate = (s: string): Date => {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, m[3] ? Number(m[3]) : 1);
  return new Date(s);
};

const formatMonth = (m: string): string => {
  if (!m) return '';
  const d = parseLocalDate(m);
  if (isNaN(d.getTime())) return m;
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
};

const formatDateShort = (dateStr: string): string => {
  if (!dateStr) return '';
  const d = parseLocalDate(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const daysUntil = (dateStr: string): number => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const t = parseLocalDate(dateStr);
  t.setHours(0, 0, 0, 0);
  return Math.round((t.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
};

// ─────────────────────────────────────────────────────────────────────────
// View metadata
// ─────────────────────────────────────────────────────────────────────────

const TABS: { id: View; label: string }[] = [
  { id: 'expenses', label: 'expenses' },
  { id: 'debts',    label: 'debts'    },
  { id: 'trend',    label: 'trend'    },
  { id: 'balance',  label: 'balance'  },
];

const VIEW_META: Record<View, { title: string; subtitle: string }> = {
  expenses: { title: '// expenses by category',     subtitle: 'split by paid / unpaid' },
  debts:    { title: '// outstanding debts',        subtitle: 'soonest first' },
  trend:    { title: '// income vs expenses · trend', subtitle: 'last 6 months' },
  balance:  { title: '// balance history',          subtitle: 'over time' },
};

// ─────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────

export const Dashboard: React.FC = () => {
  const [showAddExpenseModal, setShowAddExpenseModal] = useState(false);
  const [dateRange, setDateRange] = useState<DateRangeValue>(DEFAULT_DATE_RANGE);
  const { summary, monthlyTrend, categoriesData } = useAnalyticsStore();
  const { expenses, fetchExpenses, updateExpense } = useExpenseStore();

  const range = useMemo(
    () => presetToRange(dateRange.preset, dateRange.custom),
    [dateRange]
  );

  const { debts: loans, fetchDebts } = useDebtsStore();

  // Initial load of expenses + loans
  useEffect(() => {
    fetchExpenses();
    fetchDebts().catch(() => undefined);
  }, [fetchExpenses, fetchDebts]);

  // Analytics sync — runs on mount + when expenses, incomes, or range change
  useAnalyticsSync(range);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayMs = today.getTime();

  const inRange = useMemo(() => {
    return expenses.filter((e) => rangeContains(range, e.date));
  }, [expenses, range]);

  // Recent = already happened (up to the end of today), newest first.
  // Future-dated bills live in the pending queue instead.
  const sortedRecent = useMemo(() => {
    const endOfToday = todayMs + 24 * 60 * 60 * 1000 - 1;
    return inRange
      .filter((e) => new Date(e.date).getTime() <= endOfToday)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 8);
  }, [inRange, todayMs]);

  // Loan installments due in the selected range that are still unpaid
  // (paid ones are already recorded as expenses). All-time → up to this month.
  const installmentsDue = useMemo(() => {
    const now = new Date();
    const endOfThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    return loans.reduce((sum, loan) => {
      return (
        sum +
        loan.installments
          .filter((i) => {
            if (i.paid) return false;
            const [y, m] = i.period.split('-').map(Number);
            const lastDay = new Date(y, m, 0).getDate();
            const due = new Date(y, m - 1, Math.min(loan.paymentDay, lastDay));
            return range ? rangeContains(range, due) : due <= endOfThisMonth;
          })
          .reduce((s, i) => s + i.amount, 0)
      );
    }, 0);
  }, [loans, range]);

  const totalExpenses = summary?.expenses ?? 0;
  const totalIncome = summary?.income ?? 0;
  const balance = summary?.balance ?? 0;
  const avgExpense =
    inRange.length > 0
      ? inRange.reduce((s, e) => s + e.amount, 0) / inRange.length
      : 0;

  // Categories come straight from the backend (categoriesData is the
  // result of GET /analytics/by-category?from&to).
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

  const unpaidTotal = filteredCategories.reduce((s, c) => s + c.unpaid, 0);

  // Outstanding debts = categories that still carry an unpaid balance.
  // dueDate = the earliest unpaid expense date in that category (real data).
  const debts = useMemo<DebtItem[]>(() => {
    return filteredCategories
      .filter((c) => c.unpaid > 0)
      .map((c) => {
        const unpaidDates = inRange
          .filter((e) => e.category === c.name && !e.paid)
          .map((e) => new Date(e.date).getTime())
          .filter((t) => !isNaN(t));
        const dueDate = unpaidDates.length
          ? new Date(Math.min(...unpaidDates)).toISOString()
          : new Date().toISOString();
        return { name: c.name, total: c.total, paid: c.paid, dueDate };
      });
  }, [filteredCategories, inRange]);

  // Balance history = running cumulative net (income − expenses) per month.
  const balanceHistory = useMemo<BalancePoint[]>(() => {
    let running = 0;
    return monthlyTrend.map((m) => {
      running += m.income - m.expenses;
      return { date: `${m.month}-01`, balance: running };
    });
  }, [monthlyTrend]);

  // ── Card-level view state (only this card changes) ──
  const [view, setView] = useState<View>('expenses');
  const [contentOpacity, setContentOpacity] = useState(1);
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (fadeTimer.current) clearTimeout(fadeTimer.current);
    },
    []
  );

  const changeView = (v: View) => {
    if (v === view) return;
    setContentOpacity(0);
    if (fadeTimer.current) clearTimeout(fadeTimer.current);
    fadeTimer.current = setTimeout(() => {
      setView(v);
      setContentOpacity(1);
    }, 160);
  };

  const subtitleMain =
    view === 'expenses'
      ? `${filteredCategories.length} categories · ${inRange.length} transactions`
      : view === 'debts'
      ? `${debts.length} ${debts.length === 1 ? 'item' : 'items'} · ${formatCurrency(
          debts.reduce((s, d) => s + (d.total - d.paid), 0)
        )} remaining`
      : view === 'trend'
      ? `${VIEW_META[view].subtitle}`
      : `${balanceHistory.length} ${balanceHistory.length === 1 ? 'month' : 'months'} tracked`;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="violet">~/dashboard</Badge>
            <Badge variant="emerald">live</Badge>
          </div>
          <h1 className="mono text-3xl font-bold text-zinc-900 tracking-tight">
            Welcome back, engineer.
          </h1>
          <p className="text-zinc-500 text-sm mt-1 mono">
            <span className="text-emerald-500">$</span> {describeRange(range, dateRange.preset)}
          </p>
          <div className="mt-2">
            <CheckInStreak />
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <DateRangeFilter value={dateRange} onChange={setDateRange} />
          <Button variant="primary" size="sm" onClick={() => setShowAddExpenseModal(true)}>
            <Plus size={13} />
            <span>new expense</span>
          </Button>
        </div>
      </div>

      <RealNumberCard
        income={totalIncome}
        expenses={totalExpenses}
        installmentsDue={installmentsDue}
        rangeLabel={describeRange(range, dateRange.preset)}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat
          label="expenses"
          value={formatCurrency(totalExpenses)}
          hint={`${inRange.length} tx · unpaid ${formatCurrency(unpaidTotal)}`}
          accent="rose"
          icon={<TrendingDown size={16} />}
        />
        <Stat
          label="income"
          value={formatCurrency(totalIncome)}
          hint="all sources"
          accent="emerald"
          icon={<DollarSign size={16} />}
        />
        <Stat
          label="balance"
          value={formatCurrency(balance)}
          hint={
            balance >= 0
              ? `pending ${formatCurrency(unpaidTotal)}`
              : `overspending · ${formatCurrency(Math.abs(balance))}`
          }
          accent={balance >= 0 ? 'violet' : 'amber'}
          icon={<TrendingUp size={16} />}
        />
        <Stat
          label="avg · per expense"
          value={formatCurrency(avgExpense)}
          hint="average size"
          accent="sky"
          icon={<Code2 size={16} />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* ───────── Tabbed multi-view card (replaces CategoryBreakdown) ───────── */}
        <Card
          title={VIEW_META[view].title}
          subtitle={subtitleMain}
          actions={
            <TabSwitcher view={view} onChange={changeView} />
          }
          className="lg:col-span-2"
        >
          <div
            key={view}
            style={{
              transition: 'opacity 160ms ease-out',
              opacity: contentOpacity,
              minHeight: 320,
            }}
          >
            {view === 'expenses' && (
              <ExpensesView categories={filteredCategories} />
            )}
            {view === 'debts' && <DebtsView debts={debts} />}
            {view === 'trend' && <TrendView data={monthlyTrend} />}
            {view === 'balance' && <BalanceView data={balanceHistory} />}
          </div>
        </Card>

        <Card title="// trend · 6mo" subtitle="income vs expenses">
          <MiniBars data={monthlyTrend} />
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs mono">
              <div className="flex items-center gap-1.5">
                <span className="dot bg-emerald-500" />
                <span className="text-zinc-600">income</span>
              </div>
              <span className="font-semibold text-zinc-900 tabular-nums">
                {formatCurrency(
                  monthlyTrend.reduce((s, m) => s + m.income, 0)
                )}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs mono">
              <div className="flex items-center gap-1.5">
                <span className="dot bg-rose-500" />
                <span className="text-zinc-600">expenses</span>
              </div>
              <span className="font-semibold text-zinc-900 tabular-nums">
                {formatCurrency(
                  monthlyTrend.reduce((s, m) => s + m.expenses, 0)
                )}
              </span>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
      <Card
        title="// recent transactions"
        subtitle={`${sortedRecent.length} latest · up to today, newest first`}
        noPadding
        className="lg:col-span-2"
      >
        {sortedRecent.length === 0 ? (
          <div className="p-12 text-center mono text-xs text-zinc-400">
            // no expenses in this range — add your first one ↑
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
              {sortedRecent.map((e) => {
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

      <YearlyBills expenses={expenses} />
      </div>

      <PendingQueue
        expenses={expenses}
        onTogglePaid={async (id) => {
          const target = expenses.find((e) => (e.id ?? e._id) === id);
          if (!target) return;
          await updateExpense(id, { paid: !target.paid });
        }}
      />

      <AddExpenseModal
        isOpen={showAddExpenseModal}
        onClose={() => setShowAddExpenseModal(false)}
      />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────
// Tab switcher (right side of card header)
// ─────────────────────────────────────────────────────────────────────────

const TabSwitcher: React.FC<{ view: View; onChange: (v: View) => void }> = ({
  view,
  onChange,
}) => (
  <div className="flex items-center gap-1">
    {TABS.map((tab) => {
      const active = view === tab.id;
      return (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`mono text-[12px] uppercase tracking-wider px-2.5 py-1 rounded transition-colors ${
            active
              ? 'bg-zinc-200 text-zinc-900 font-medium'
              : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
          }`}
        >
          {tab.label}
        </button>
      );
    })}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────
// EXPENSES view — hand-built bars (matches existing visual style)
// ─────────────────────────────────────────────────────────────────────────

const ExpensesView: React.FC<{
  categories: { name: string; paid: number; unpaid: number; total: number }[];
}> = ({ categories }) => {
  if (categories.length === 0) {
    return (
      <div className="py-12 mono text-xs text-zinc-400 text-center">
        // no data in this range
      </div>
    );
  }
  const max = Math.max(...categories.map((c) => c.total), 1);
  const grandTotal = categories.reduce((s, c) => s + c.total, 0);
  const totalPaid = categories.reduce((s, c) => s + c.paid, 0);
  const totalUnpaid = categories.reduce((s, c) => s + c.unpaid, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between pb-3 border-b border-zinc-100">
        <div>
          <div className="mono text-[10px] uppercase tracking-wider text-zinc-500">
            total
          </div>
          <div className="mono text-2xl font-bold text-zinc-900 tabular-nums mt-0.5">
            {formatCurrency(grandTotal)}
          </div>
        </div>
        <div className="flex items-center gap-4 mono text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="dot bg-emerald-500" style={{ width: 8, height: 8 }} />
            <span className="text-zinc-600">paid</span>
            <span className="font-semibold text-zinc-900 tabular-nums">
              {formatCurrency(totalPaid)}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="dot bg-rose-500" style={{ width: 8, height: 8 }} />
            <span className="text-zinc-600">unpaid</span>
            <span className="font-semibold text-rose-600 tabular-nums">
              {formatCurrency(totalUnpaid)}
            </span>
          </span>
        </div>
      </div>

      <ul className="space-y-3">
        {categories.map((cat, i) => {
          const paidPct = cat.total > 0 ? (cat.paid / cat.total) * 100 : 100;
          const unpaidPct = 100 - paidPct;
          const widthPct = (cat.total / max) * 100;
          const sharePct = grandTotal > 0 ? (cat.total / grandTotal) * 100 : 0;
          return (
            <li key={cat.name}>
              <div className="flex items-center gap-2 mono text-xs">
                <span className="text-zinc-400 text-[10px] tabular-nums w-5 shrink-0">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className={`pill ${accentColor(cat.name)} border`}>
                  {cat.name}
                </span>
                <span className="text-zinc-300 text-[10px] tabular-nums">
                  {sharePct.toFixed(1)}%
                </span>
                <span className="flex-1" />
                <span className="font-semibold text-zinc-900 tabular-nums whitespace-nowrap">
                  {formatCurrency(cat.total)}
                </span>
              </div>
              <div className="ml-7 mt-1.5">
                <div
                  className="h-2 bg-zinc-100 rounded-full overflow-hidden flex"
                  style={{ width: `${widthPct}%`, minWidth: 4 }}
                  title={cat.name}
                >
                  <div
                    className="bg-emerald-500 h-full"
                    style={{ width: `${paidPct}%` }}
                  />
                  {unpaidPct > 0 && (
                    <div
                      className="bg-rose-500 h-full"
                      style={{ width: `${unpaidPct}%` }}
                    />
                  )}
                </div>
                <div className="mono text-[10px] mt-1 flex items-center gap-3 text-zinc-500 flex-wrap">
                  <span className="flex items-center gap-1">
                    <span
                      className="dot bg-emerald-500"
                      style={{ width: 6, height: 6 }}
                    />
                    paid {formatCurrency(cat.paid)}
                  </span>
                  {cat.unpaid > 0 && (
                    <span className="flex items-center gap-1 text-rose-600">
                      <span
                        className="dot bg-rose-500"
                        style={{ width: 6, height: 6 }}
                      />
                      unpaid {formatCurrency(cat.unpaid)}{' '}
                      <span className="text-rose-500/70">
                        ({unpaidPct.toFixed(0)}%)
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────
// DEBTS view — hand-built bars, soonest first, due-in-X-days badge
// ─────────────────────────────────────────────────────────────────────────

const DebtsView: React.FC<{ debts: DebtItem[] }> = ({ debts }) => {
  const sorted = useMemo(
    () =>
      [...debts].sort(
        (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      ),
    [debts]
  );

  if (debts.length === 0) {
    return (
      <div className="py-12 mono text-xs text-zinc-400 text-center">
        // no outstanding debts — all caught up ✓
      </div>
    );
  }
  const totalRemaining = debts.reduce((s, d) => s + (d.total - d.paid), 0);
  const max = Math.max(...debts.map((d) => d.total), 1);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between pb-3 border-b border-zinc-100">
        <div>
          <div className="mono text-[10px] uppercase tracking-wider text-zinc-500">
            remaining
          </div>
          <div className="mono text-2xl font-bold text-amber-600 tabular-nums mt-0.5">
            {formatCurrency(totalRemaining)}
          </div>
        </div>
        <div className="flex items-center gap-1.5 mono text-[11px] text-zinc-500">
          <span className="dot bg-amber-500" style={{ width: 8, height: 8 }} />
          <span>pending</span>
        </div>
      </div>

      <ul className="space-y-3">
        {sorted.map((debt, i) => {
          const remaining = debt.total - debt.paid;
          const paidPct = debt.total > 0 ? (debt.paid / debt.total) * 100 : 100;
          const unpaidPct = 100 - paidPct;
          const widthPct = (debt.total / max) * 100;
          const days = daysUntil(debt.dueDate);
          const overdue = days < 0;
          const soon = days >= 0 && days <= 7;
          const daysText = overdue
            ? `${Math.abs(days)}d late`
            : days === 0
            ? 'due today'
            : days === 1
            ? 'tomorrow'
            : `${days}d left`;
          const daysClass = overdue
            ? 'bg-rose-100 text-rose-700 border border-rose-200'
            : soon
            ? 'bg-amber-100 text-amber-700 border border-amber-200'
            : 'bg-zinc-100 text-zinc-600 border border-zinc-200';

          return (
            <li key={debt.name}>
              <div className="flex items-center gap-2 mono text-xs">
                <span className="text-zinc-400 text-[10px] tabular-nums w-5 shrink-0">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className={`pill ${accentColor(debt.name)} border`}>
                  {debt.name}
                </span>
                <span className="text-zinc-300 text-[10px] tabular-nums">
                  {paidPct.toFixed(0)}%
                </span>
                <span className="flex-1" />
                <span className="font-semibold text-zinc-900 tabular-nums whitespace-nowrap">
                  {formatCurrency(remaining)}
                </span>
                <span
                  className={`mono text-[10px] tabular-nums px-1.5 py-0.5 rounded whitespace-nowrap ${daysClass}`}
                >
                  {daysText}
                </span>
              </div>
              <div className="ml-7 mt-1.5">
                <div
                  className="h-2 bg-zinc-100 rounded-full overflow-hidden flex"
                  style={{ width: `${widthPct}%`, minWidth: 4 }}
                  title={debt.name}
                >
                  <div
                    className="bg-emerald-500 h-full"
                    style={{ width: `${paidPct}%` }}
                  />
                  <div
                    className="bg-rose-500 h-full"
                    style={{ width: `${unpaidPct}%` }}
                  />
                </div>
                <div className="mono text-[10px] mt-1 flex items-center gap-3 text-zinc-500 flex-wrap">
                  <span className="flex items-center gap-1">
                    <span
                      className="dot bg-emerald-500"
                      style={{ width: 6, height: 6 }}
                    />
                    paid {formatCurrency(debt.paid)}
                  </span>
                  <span className="flex items-center gap-1 text-rose-600">
                    <span
                      className="dot bg-rose-500"
                      style={{ width: 6, height: 6 }}
                    />
                    remaining {formatCurrency(remaining)}
                  </span>
                  <span className="text-zinc-400">
                    due {formatDateShort(debt.dueDate)}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────
// TREND view — Recharts area chart, income (emerald) vs expenses (rose)
// ─────────────────────────────────────────────────────────────────────────

interface MonthlyTotal {
  month: string;
  income: number;
  expenses: number;
}

const TrendView: React.FC<{ data: MonthlyTotal[] }> = ({ data }) => {
  const totalIncome = data.reduce((s, d) => s + d.income, 0);
  const totalExpenses = data.reduce((s, d) => s + d.expenses, 0);
  const net = totalIncome - totalExpenses;

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between pb-3 border-b border-zinc-100">
        <div>
          <div className="mono text-[10px] uppercase tracking-wider text-zinc-500">
            net
          </div>
          <div
            className={`mono text-2xl font-bold tabular-nums mt-0.5 ${
              net >= 0 ? 'text-zinc-900' : 'text-rose-600'
            }`}
          >
            {formatCurrency(net)}
          </div>
        </div>
        <div className="flex items-center gap-4 mono text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="dot bg-emerald-500" style={{ width: 8, height: 8 }} />
            <span className="text-zinc-600">income</span>
            <span className="font-semibold text-zinc-900 tabular-nums">
              {formatCurrency(totalIncome)}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="dot bg-rose-500" style={{ width: 8, height: 8 }} />
            <span className="text-zinc-600">expenses</span>
            <span className="font-semibold text-zinc-900 tabular-nums">
              {formatCurrency(totalExpenses)}
            </span>
          </span>
        </div>
      </div>

      <div style={{ width: '100%', height: 180 }}>
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 10, fill: '#71717a', fontFamily: 'monospace' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: string) => formatMonth(v)}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#71717a', fontFamily: 'monospace' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `$${formatCompact(v)}`}
            />
            <Tooltip
              content={<TrendTooltip />}
              cursor={{ stroke: '#d4d4d8' }}
            />
            <Area
              type="monotone"
              dataKey="income"
              stroke="#22c55e"
              strokeWidth={2}
              fill="#22c55e"
              fillOpacity={0.08}
            />
            <Area
              type="monotone"
              dataKey="expenses"
              stroke="#ef4444"
              strokeWidth={2}
              fill="#ef4444"
              fillOpacity={0.08}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mono text-[11px] flex items-center gap-3 text-zinc-500 flex-wrap">
        <span className="flex items-center gap-1.5">
          <span className="dot bg-emerald-500" style={{ width: 8, height: 8 }} />
          income{' '}
          <span className="font-semibold text-zinc-900 tabular-nums">
            {formatCurrency(totalIncome)}
          </span>
        </span>
        <span className="text-zinc-300">·</span>
        <span className="flex items-center gap-1.5">
          <span className="dot bg-rose-500" style={{ width: 8, height: 8 }} />
          expenses{' '}
          <span className="font-semibold text-zinc-900 tabular-nums">
            {formatCurrency(totalExpenses)}
          </span>
        </span>
        <span className="text-zinc-300">·</span>
        <span className="flex items-center gap-1.5">
          <span className="dot bg-zinc-500" style={{ width: 8, height: 8 }} />
          net{' '}
          <span
            className={`font-semibold tabular-nums ${
              net >= 0 ? 'text-zinc-900' : 'text-rose-600'
            }`}
          >
            {formatCurrency(net)}
          </span>
        </span>
      </div>
    </div>
  );
};

const TrendTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ dataKey: string; value: number; color: string }>;
  label?: string;
}> = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-zinc-200 rounded px-2.5 py-2 mono text-[11px]">
      <div className="text-zinc-500 mb-1">{formatMonth(label ?? '')}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-1.5">
          <span
            className="dot"
            style={{ background: p.color, width: 6, height: 6 }}
          />
          <span className="capitalize text-zinc-600">{p.dataKey}:</span>
          <span className="font-semibold text-zinc-900 tabular-nums">
            {formatCurrency(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────
// BALANCE view — Recharts single area with very light gradient fill
// ─────────────────────────────────────────────────────────────────────────

const BalanceView: React.FC<{ data: BalancePoint[] }> = ({ data }) => {
  const last = data[data.length - 1]?.balance ?? 0;
  const first = data[0]?.balance ?? 0;
  const delta = last - first;
  const positive = delta >= 0;

  if (data.length === 0) {
    return (
      <div className="py-12 mono text-xs text-zinc-400 text-center">
        // no balance history yet
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between pb-3 border-b border-zinc-100">
        <div>
          <div className="mono text-[10px] uppercase tracking-wider text-zinc-500">
            current balance
          </div>
          <div
            className={`mono text-2xl font-bold tabular-nums mt-0.5 ${
              last >= 0 ? 'text-zinc-900' : 'text-rose-600'
            }`}
          >
            {formatCurrency(last)}
          </div>
        </div>
        <div className="flex items-center gap-3 mono text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="dot bg-zinc-900" style={{ width: 8, height: 8 }} />
            <span className="text-zinc-600">balance</span>
          </span>
          <span
            className={`font-semibold tabular-nums ${
              positive ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {positive ? '↑' : '↓'} {formatCurrency(Math.abs(delta))}
          </span>
        </div>
      </div>

      <div style={{ width: '100%', height: 180 }}>
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: '#71717a', fontFamily: 'monospace' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: string) => formatDateShort(v)}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#71717a', fontFamily: 'monospace' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `$${formatCompact(v)}`}
            />
            <Tooltip
              content={<BalanceTooltip />}
              cursor={{ stroke: '#d4d4d8' }}
            />
            <Area
              type="monotone"
              dataKey="balance"
              stroke="#18181b"
              strokeWidth={2}
              fill="#18181b"
              fillOpacity={0.08}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

const BalanceTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ value: number; color: string }>;
  label?: string;
}> = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-zinc-200 rounded px-2.5 py-2 mono text-[11px]">
      <div className="text-zinc-500 mb-1">{formatDateShort(label ?? '')}</div>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span
            className="dot"
            style={{ background: p.color, width: 6, height: 6 }}
          />
          <span className="text-zinc-600">balance:</span>
          <span className="font-semibold text-zinc-900 tabular-nums">
            {formatCurrency(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
};
