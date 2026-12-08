import React from 'react';
import { BookmarkCheck, Clock } from 'lucide-react';
import { CATEGORIES } from '../../lib/constants';
import type { ExpenseCategory, Member, Stop } from '../../types';
import { Avatar, CategoryIcon, cn } from '../ui';

interface ExpenseMetaFieldsProps {
  title: string;
  category: ExpenseCategory;
  spentOn: string;
  spentTime: string;
  hasExplicitTime: boolean;
  dayNum: number | null;
  stopId: string;
  orderedStops: Stop[];
  isFixed: boolean;
  payerId: string;
  members: Member[];
  onTitleChange: (value: string) => void;
  onCategoryChange: (cat: ExpenseCategory) => void;
  onDateOrTimeChange: (nextDate: string, nextTime: string, nextExplicit: boolean) => void;
  onStopChange: (stopId: string) => void;
  onFixedChange: (isFixed: boolean) => void;
  onPayerChange: (memberId: string) => void;
}

/** Title, category picker, date/time, linked route stop, upfront fixed flag, and payer selector. */
export const ExpenseMetaFields: React.FC<ExpenseMetaFieldsProps> = ({
  title,
  category,
  spentOn,
  spentTime,
  hasExplicitTime,
  dayNum,
  stopId,
  orderedStops,
  isFixed,
  payerId,
  members,
  onTitleChange,
  onCategoryChange,
  onDateOrTimeChange,
  onStopChange,
  onFixedChange,
  onPayerChange,
}) => (
  <>
    <div>
      <label htmlFor="expense-title-input" className="block text-xs font-semibold text-ink mb-1">
        What was it for? *
      </label>
      <input
        id="expense-title-input"
        type="text"
        required
        maxLength={120}
        value={title}
        onChange={(e) => onTitleChange(e.target.value)}
        placeholder="e.g., Dinner at Chokhi Dhani, Jaipur hotel, Scooter rental..."
        className="w-full rounded-xl border border-sandstone bg-alabaster px-3.5 py-2.5 text-sm text-ink placeholder:text-stonewarm/70 focus:border-terra-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-terra-500/20"
      />
    </div>

    <div>
      <span id="expense-category-lbl" className="block text-xs font-semibold text-ink mb-1.5">
        Category
      </span>
      <div role="group" aria-labelledby="expense-category-lbl" className="grid grid-cols-3 gap-1.5">
        {CATEGORIES.map((c) => {
          const active = category === c.id;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={active}
              onClick={() => onCategoryChange(c.id)}
              style={
                active ? { backgroundColor: c.bg, borderColor: c.color, color: c.text } : undefined
              }
              className={cn(
                'flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all',
                active
                  ? 'font-semibold shadow-sm'
                  : 'border-sandstone bg-white text-slatewarm hover:bg-alabaster'
              )}
            >
              <CategoryIcon category={c.id} className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{c.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="expense-date-input" className="text-xs font-semibold text-ink">
            Date{' '}
            {dayNum && dayNum > 0 ? (
              <span className="text-terra-600 font-normal">· Day {dayNum}</span>
            ) : (
              ''
            )}
          </label>
          <button
            type="button"
            onClick={() => onDateOrTimeChange(spentOn, spentTime, !hasExplicitTime)}
            className="text-[10px] font-medium text-stonewarm hover:text-terra-600 inline-flex items-center gap-0.5"
          >
            <Clock className="w-2.5 h-2.5" aria-hidden="true" />
            {hasExplicitTime ? 'Hide time' : '+ Time'}
          </button>
        </div>
        <div className="flex gap-1.5">
          <input
            id="expense-date-input"
            type="date"
            required
            value={spentOn}
            onChange={(e) => onDateOrTimeChange(e.target.value, spentTime, hasExplicitTime)}
            className="flex-1 rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
          />
          {hasExplicitTime && (
            <input
              type="time"
              aria-label="Expense time"
              value={spentTime}
              onChange={(e) => onDateOrTimeChange(spentOn, e.target.value, true)}
              className="w-24 rounded-xl border border-sandstone bg-alabaster px-2 py-2 text-xs font-mono text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
            />
          )}
        </div>
      </div>

      <div>
        <label htmlFor="expense-stop-select" className="block text-xs font-semibold text-ink mb-1">
          Linked Stop (optional)
        </label>
        <select
          id="expense-stop-select"
          value={stopId}
          onChange={(e) => onStopChange(e.target.value)}
          className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
        >
          <option value="">General / En-route</option>
          {orderedStops.map((s, i) => (
            <option key={s.id} value={s.id}>
              {i + 1}. {s.name}
            </option>
          ))}
        </select>
      </div>
    </div>

    <label className="flex items-center justify-between gap-3 rounded-xl border border-sandstone bg-alabaster/70 px-3.5 py-2.5 cursor-pointer hover:bg-linen/60 transition-colors">
      <div className="flex items-center gap-2.5">
        <BookmarkCheck
          className={cn('w-4 h-4 shrink-0', isFixed ? 'text-amber-600' : 'text-stonewarm')}
          aria-hidden="true"
        />
        <div>
          <div className="text-xs font-semibold text-ink">Fixed / Upfront Booking Cost</div>
          <div className="text-[11px] text-stonewarm">
            Pre-booked hotel, train tickets, rental car, or shared passes
          </div>
        </div>
      </div>
      <input
        type="checkbox"
        checked={isFixed}
        onChange={(e) => onFixedChange(e.target.checked)}
        className="h-4 w-4 accent-terra-600 rounded"
      />
    </label>

    <div>
      <span id="expense-payer-lbl" className="block text-xs font-semibold text-ink mb-1.5">
        Paid By *
      </span>
      <div role="group" aria-labelledby="expense-payer-lbl" className="flex flex-wrap gap-1.5">
        {members.map((m) => {
          const active = payerId === m.id;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={active}
              onClick={() => onPayerChange(m.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border pl-1 pr-3 py-1 text-xs font-medium transition-all',
                active
                  ? 'border-ink bg-ink text-white shadow-sm'
                  : 'border-sandstone bg-white text-slatewarm hover:bg-alabaster'
              )}
            >
              <Avatar name={m.name} color={m.avatar_color} size="xs" />
              <span>{m.name.split(' ')[0]}</span>
            </button>
          );
        })}
      </div>
    </div>
  </>
);
