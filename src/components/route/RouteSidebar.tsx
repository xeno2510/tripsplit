import React from 'react';
import { ArrowRight, CheckSquare, Square } from 'lucide-react';
import { toggleChecklistItem } from '../../lib/api';
import { formatMoney } from '../../lib/math';
import type { ChecklistItem, MemberBalance } from '../../types';
import { Avatar, Badge, cn } from '../ui';

interface RouteSidebarProps {
  currency: string;
  balances: MemberBalance[];
  checklist: ChecklistItem[];
  onJumpTab: (tab: 'expenses' | 'balances' | 'group') => void;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

/** Compact live running balances and shared checklist preview beneath the route map. */
export const RouteSidebar: React.FC<RouteSidebarProps> = ({
  currency,
  balances,
  checklist,
  onJumpTab,
  onRefresh,
  onToast,
}) => {
  const doneChecklist = checklist.filter((c) => c.is_done).length;

  return (
    <>
      <div className="rounded-2xl border border-sandstone bg-white p-4 shadow-card">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-ink">Live Running Balances</h3>
            <p className="text-[11px] text-stonewarm">Net owed/owing after recorded payments</p>
          </div>
          <button
            type="button"
            onClick={() => onJumpTab('balances')}
            className="text-xs font-semibold text-terra-600 hover:text-terra-700 inline-flex items-center gap-0.5"
          >
            Settle <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-2.5">
          {balances.map((b) => {
            const net = b.remainingNetCents;
            const isPos = net > 0;
            const isNeg = net < 0;
            return (
              <div
                key={b.memberId}
                className="flex items-center justify-between gap-3 rounded-xl bg-alabaster/80 px-3 py-2 border border-sandstone/60"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={b.name} color={b.avatarColor} size="sm" dimmed={Boolean(b.leftAt)} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink truncate flex items-center gap-1.5">
                      <span>{b.name}</span>
                      {b.leftAt && (
                        <Badge tone="rose" className="text-[9px] px-1.5 py-0">
                          Left
                        </Badge>
                      )}
                    </div>
                    <div className="text-[10px] text-stonewarm font-mono tabular-nums">
                      Paid {formatMoney(b.paidCents, currency)} · Share{' '}
                      {formatMoney(b.consumedCents, currency)}
                    </div>
                  </div>
                </div>
                <div
                  className={cn(
                    'text-xs font-bold font-mono tabular-nums shrink-0',
                    isPos && 'text-tealdeep-600',
                    isNeg && 'text-rose-600',
                    !isPos && !isNeg && 'text-stonewarm'
                  )}
                >
                  {net === 0 ? 'Settled' : formatMoney(net, currency, { signed: true })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {checklist.length > 0 && (
        <div className="rounded-2xl border border-sandstone bg-white p-4 shadow-card">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div>
              <h3 className="text-sm font-semibold text-ink">Shared Trip Checklist</h3>
              <p className="text-[11px] text-stonewarm">
                {doneChecklist} of {checklist.length} ready · live synced
              </p>
            </div>
            <button
              type="button"
              onClick={() => onJumpTab('group')}
              className="text-xs font-semibold text-terra-600 hover:text-terra-700"
            >
              Manage
            </button>
          </div>
          <div className="h-1.5 w-full rounded-full bg-linen overflow-hidden mb-3">
            <div
              className="h-full bg-tealdeep-600 rounded-full transition-all duration-300"
              style={{
                width: `${Math.round((doneChecklist / checklist.length) * 100)}%`,
              }}
            />
          </div>
          <div className="space-y-1.5">
            {checklist.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={async () => {
                  try {
                    await toggleChecklistItem(item.id, !item.is_done);
                    await onRefresh();
                  } catch (err) {
                    onToast('error', err instanceof Error ? err.message : 'Update failed');
                  }
                }}
                className="w-full flex items-center gap-2 text-left rounded-lg px-2 py-1.5 text-xs hover:bg-alabaster transition-colors"
              >
                {item.is_done ? (
                  <CheckSquare className="w-4 h-4 text-tealdeep-600 shrink-0" aria-hidden="true" />
                ) : (
                  <Square className="w-4 h-4 text-sanddark shrink-0" aria-hidden="true" />
                )}
                <span className={cn('flex-1 truncate', item.is_done && 'line-through text-stonewarm')}>
                  {item.title}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
