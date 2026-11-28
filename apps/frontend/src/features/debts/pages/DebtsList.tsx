import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Check, Clock, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Card, Button, Badge, Stat } from '../../../components/ui';
import { AddDebtModal } from '../../../components/modals/AddDebtModal';
import { useDebtsStore } from '../../../stores/debtsStore';
import type { Debt, Installment } from '../../../services/debtsService';
import { formatCompact, formatCurrency } from '../../../utils/format';

// ── Date helpers ──
const startOfToday = (): Date => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// Due date of an installment: its month + the debt's payment day, clamped to
// the last day of the month (e.g. day 31 in a 30-day month).
const dueDate = (period: string, paymentDay: number): Date => {
  const [y, m] = period.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return new Date(y, m - 1, Math.min(paymentDay, lastDay));
};

const monthLabel = (period: string): string => {
  const [y, m] = period.split('-').map(Number);
  return new Date(y, m - 1, 1)
    .toLocaleDateString('es-CO', { month: 'short', year: '2-digit' })
    .replace('.', '');
};

interface DebtStats {
  total: number;
  paidAmount: number;
  remaining: number;
  paidCount: number;
  count: number;
  overdue: Installment[];
  upToDate: boolean;
  finished: boolean;
  progress: number;
  uniformAmount: number | null; // the shared installment amount, or null if irregular
}

const computeDebt = (debt: Debt, today: Date): DebtStats => {
  const inst = debt.installments;
  const total = inst.reduce((s, i) => s + i.amount, 0);
  const paidAmount = inst.reduce((s, i) => s + (i.paid ? i.amount : 0), 0);
  const paidCount = inst.filter((i) => i.paid).length;
  const overdue = inst.filter(
    (i) => !i.paid && dueDate(i.period, debt.paymentDay) < today,
  );
  const amounts = new Set(inst.map((i) => i.amount));
  return {
    total,
    paidAmount,
    remaining: total - paidAmount,
    paidCount,
    count: inst.length,
    overdue,
    upToDate: overdue.length === 0,
    finished: inst.length > 0 && paidCount === inst.length,
    progress: total > 0 ? (paidAmount / total) * 100 : 0,
    uniformAmount: amounts.size === 1 ? [...amounts][0] : null,
  };
};

export const DebtsList: React.FC = () => {
  const { debts, fetchDebts, togglePeriod, deleteDebt } = useDebtsStore();
  const [showModal, setShowModal] = useState(false);
  const today = startOfToday();

  useEffect(() => {
    fetchDebts();
  }, [fetchDebts]);

  const stats = useMemo(
    () => debts.map((d) => ({ debt: d, s: computeDebt(d, today) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [debts],
  );

  const totalRemaining = stats.reduce((sum, { s }) => sum + s.remaining, 0);
  const totalPaid = stats.reduce((sum, { s }) => sum + s.paidAmount, 0);
  const overdueCount = stats.filter(({ s }) => !s.upToDate && !s.finished).length;
  // Next month's commitment across unfinished debts.
  const nextMonthDue = stats.reduce((sum, { debt, s }) => {
    if (s.finished) return sum;
    const next = debt.installments.find(
      (i) => !i.paid && dueDate(i.period, debt.paymentDay) >= today,
    );
    return sum + (next?.amount ?? 0);
  }, 0);

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    await deleteDebt(id);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <Badge variant="violet">~/debts</Badge>
          <h1 className="mono text-3xl font-bold text-zinc-900 tracking-tight mt-1">
            Monthly debts
          </h1>
          <p className="text-zinc-500 text-sm mt-1">
            {debts.length} {debts.length === 1 ? 'plan' : 'plans'} ·{' '}
            {overdueCount > 0 ? (
              <span className="text-rose-600">{overdueCount} behind</span>
            ) : (
              <span className="text-emerald-600">all up to date</span>
            )}
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setShowModal(true)}>
          <Plus size={13} />
          <span>new debt</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat
          label="total remaining"
          value={formatCurrency(totalRemaining)}
          hint="across all plans"
          accent="rose"
        />
        <Stat
          label="total paid"
          value={formatCurrency(totalPaid)}
          hint="installments cleared"
          accent="emerald"
        />
        <Stat
          label="next payment"
          value={formatCurrency(nextMonthDue)}
          hint="upcoming installments"
          accent="violet"
        />
        <Stat
          label="behind"
          value={String(overdueCount)}
          hint={overdueCount > 0 ? 'plans overdue' : 'you are current'}
          accent={overdueCount > 0 ? 'amber' : 'sky'}
        />
      </div>

      {debts.length === 0 ? (
        <Card title="// debts.json" subtitle="monthly installment plans">
          <div className="py-12 text-center mono text-xs text-zinc-400">
            <span className="text-violet-500">{'/**'}</span> no debts yet — add
            your first plan ↑ <span className="text-violet-500">{'**/'}</span>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {stats.map(({ debt, s }) => (
            <DebtCard
              key={debt.id ?? debt._id}
              debt={debt}
              s={s}
              today={today}
              onToggle={(period) =>
                togglePeriod((debt.id ?? debt._id) as string, period)
              }
              onDelete={() =>
                handleDelete((debt.id ?? debt._id) as string, debt.name)
              }
            />
          ))}
        </div>
      )}

      <AddDebtModal isOpen={showModal} onClose={() => setShowModal(false)} />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────
// Debt card — header, progress bar, and the clickable month grid
// ─────────────────────────────────────────────────────────────────────────

const StatusBadge: React.FC<{ s: DebtStats }> = ({ s }) => {
  if (s.finished)
    return (
      <span className="pill pill-positive inline-flex items-center gap-1">
        <CheckCircle2 size={11} /> paid off
      </span>
    );
  if (s.upToDate)
    return (
      <span className="pill pill-positive inline-flex items-center gap-1">
        <Check size={11} /> up to date
      </span>
    );
  return (
    <span className="pill pill-negative inline-flex items-center gap-1">
      <AlertTriangle size={11} /> {s.overdue.length} behind
    </span>
  );
};

const DebtCard: React.FC<{
  debt: Debt;
  s: DebtStats;
  today: Date;
  onToggle: (period: string) => void;
  onDelete: () => void;
}> = ({ debt, s, today, onToggle, onDelete }) => {
  const amountLabel = s.uniformAmount
    ? `${formatCurrency(s.uniformAmount)}/mo`
    : 'irregular plan';

  return (
    <Card
      title={`// ${debt.name}`}
      subtitle={`${amountLabel} · due day ${debt.paymentDay} · ${s.paidCount}/${s.count} installments`}
      actions={
        <div className="flex items-center gap-2">
          <StatusBadge s={s} />
          <button
            onClick={onDelete}
            className="mono text-xs text-zinc-400 hover:text-rose-600 inline-flex items-center gap-1 transition-colors"
          >
            <Trash2 size={11} />
            delete
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Remaining vs total */}
        <div className="flex items-baseline justify-between pb-3 border-b border-zinc-100">
          <div>
            <div className="mono text-[10px] uppercase tracking-wider text-zinc-500">
              remaining
            </div>
            <div
              className={`mono text-2xl font-bold tabular-nums mt-0.5 ${
                s.finished ? 'text-emerald-600' : 'text-zinc-900'
              }`}
            >
              {formatCurrency(s.remaining)}
            </div>
          </div>
          <div className="text-right mono text-[11px] text-zinc-500">
            <div>
              paid{' '}
              <span className="font-semibold text-emerald-600 tabular-nums">
                {formatCurrency(s.paidAmount)}
              </span>
            </div>
            <div>
              of{' '}
              <span className="font-semibold text-zinc-700 tabular-nums">
                {formatCurrency(s.total)}
              </span>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div>
          <div className="h-2 bg-zinc-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                s.finished ? 'bg-emerald-500' : 'bg-[color:var(--accent)]'
              }`}
              style={{ width: `${s.progress}%` }}
            />
          </div>
          <div className="mono text-[10px] text-zinc-400 mt-1">
            {s.progress.toFixed(0)}% paid
          </div>
        </div>

        {/* Month grid — click to mark an installment paid/unpaid */}
        <div>
          <div className="mono text-[10px] uppercase tracking-wider text-zinc-400 mb-2 flex items-center gap-1.5">
            <Clock size={11} /> installments — click to toggle paid
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-1.5">
            {debt.installments.map((inst, i) => {
              const due = dueDate(inst.period, debt.paymentDay);
              const overdue = !inst.paid && due < today;
              const cls = inst.paid
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                : overdue
                  ? 'bg-rose-50 border-rose-300 text-rose-600 hover:bg-rose-100'
                  : 'bg-white border-zinc-200 text-zinc-500 hover:border-zinc-300';
              const isThisMonth =
                inst.period ===
                `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
              return (
                <button
                  key={inst.period}
                  onClick={() => onToggle(inst.period)}
                  title={`Installment ${i + 1} · due ${due.toLocaleDateString('es-CO')} · ${formatCurrency(inst.amount)}`}
                  className={`mono rounded border px-1.5 py-1.5 flex flex-col items-center gap-0.5 transition-colors ${cls} ${
                    isThisMonth ? 'ring-1 ring-[color:var(--accent)]' : ''
                  }`}
                >
                  <span className="text-[10px] tabular-nums">
                    {monthLabel(inst.period)}
                  </span>
                  <span className="text-[9px] tabular-nums opacity-70">
                    {formatCompact(inst.amount)}
                  </span>
                  {inst.paid ? (
                    <Check size={11} />
                  ) : overdue ? (
                    <AlertTriangle size={11} />
                  ) : (
                    <span className="text-[9px] text-zinc-300">·</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
};
