import React, { useMemo } from 'react';
import { CalendarClock } from 'lucide-react';
import { Card } from '../../../components/ui';
import type { Expense } from '../../../types';
import { formatCurrency, formatDate } from '../../../utils/format';

// Months left to save, counting the current month and the due month
// (Nov → Dec = 2). Overdue or due this month → 1.
const monthsToSave = (due: Date, now: Date): number =>
  Math.max(
    1,
    (due.getFullYear() - now.getFullYear()) * 12 +
      (due.getMonth() - now.getMonth()) +
      1,
  );

// "A" of the CASH method: annual bills, paid monthly.
export const YearlyBills: React.FC<{ expenses: Expense[]; className?: string }> = ({
  expenses,
  className = '',
}) => {
  const bills = useMemo(() => {
    const now = new Date();
    return expenses
      .filter((e) => e.yearly && !e.paid)
      .map((e) => {
        const due = new Date(e.date);
        const months = monthsToSave(due, now);
        return {
          id: e.id ?? e._id ?? e.description,
          name: e.description,
          amount: e.amount,
          due,
          months,
          perMonth: Math.ceil(e.amount / months / 100) * 100,
          overdue: due.getTime() < now.getTime(),
        };
      })
      .sort((a, b) => a.due.getTime() - b.due.getTime());
  }, [expenses]);

  const totalPerMonth = bills.reduce((s, b) => s + b.perMonth, 0);

  return (
    <Card
      title="// yearly bills"
      subtitle={
        bills.length
          ? `set aside ${formatCurrency(totalPerMonth)}/mo`
          : 'mark an expense as yearly to plan for it'
      }
      noPadding
      className={className}
    >
      {bills.length === 0 ? (
        <div className="p-8 text-center mono text-xs text-zinc-400">
          // no yearly bills yet
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {bills.map((b) => (
            <li key={b.id} className="px-5 py-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-zinc-900 truncate">{b.name}</div>
                  <div className="mono text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5">
                    <CalendarClock size={11} />
                    <span className={b.overdue ? 'text-rose-600' : ''}>
                      {b.overdue ? 'overdue · ' : 'due '}
                      {formatDate(b.due)}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="mono text-sm font-semibold text-zinc-900 tabular-nums">
                    {formatCurrency(b.amount)}
                  </div>
                </div>
              </div>
              <div
                className="mt-2 mono text-[11px] px-2 py-1 rounded inline-flex items-center gap-1"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-strong)' }}
              >
                save <span className="font-semibold tabular-nums">{formatCurrency(b.perMonth)}</span>
                per month · {b.months} {b.months === 1 ? 'month' : 'months'} left
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};
