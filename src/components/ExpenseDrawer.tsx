import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Check,
  Clock,
  Globe,
  Info,
  Lock,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  Expense,
  ExpenseCategory,
  Member,
  SplitDraftInput,
  SplitType,
  Stop,
  Trip,
} from '../types';
import {
  CATEGORIES,
  CURRENCIES,
  getSuggestedFxRate,
} from '../lib/constants';
import {
  calculateEqualSplit,
  calculateProportionalSplit,
  checkMemberEligibility,
  formatMoney,
  getCurrencyMeta,
  getTripDayNumber,
  isoToLocalDate,
  minorToInputString,
  parseMoneyToMinor,
  validateSplitsSum,
} from '../lib/math';
import { ConflictError, saveExpenseWithSplits } from '../lib/api';
import { Avatar, Badge, Button, CategoryIcon, Drawer, cn } from './ui';

interface ExpenseDrawerProps {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  members: Member[];
  stops: Stop[];
  currentMember: Member | null;
  editingExpense: Expense | null;
  defaultStopId?: string | null;
  defaultIsFixed?: boolean;
  onSaved: () => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', msg: string) => void;
}

function defaultTripDate(trip: Trip): string {
  const today = isoToLocalDate(new Date().toISOString());
  if (trip.start_date && trip.end_date) {
    if (today >= trip.start_date && today <= trip.end_date) return today;
    return trip.end_date;
  }
  return trip.start_date || today;
}

function nowTimeString(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const ExpenseDrawer: React.FC<ExpenseDrawerProps> = ({
  open,
  onClose,
  trip,
  members,
  stops,
  currentMember,
  editingExpense,
  defaultStopId = null,
  defaultIsFixed = false,
  onSaved,
  onToast,
}) => {
  const isAdmin = currentMember?.role === 'admin';
  const baseCurrency = trip.currency || 'INR';
  const baseMeta = getCurrencyMeta(baseCurrency);
  const orderedStops = useMemo(() => [...stops].sort((a, b) => a.pos - b.pos), [stops]);

  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [useForeignCurrency, setUseForeignCurrency] = useState(false);
  const [origCurrency, setOrigCurrency] = useState(baseCurrency);
  const [fxRateInput, setFxRateInput] = useState('1');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [spentOn, setSpentOn] = useState(defaultTripDate(trip));
  const [hasExplicitTime, setHasExplicitTime] = useState(false);
  const [spentTime, setSpentTime] = useState(nowTimeString());
  const [payerId, setPayerId] = useState(currentMember?.id || members[0]?.id || '');
  const [isFixed, setIsFixed] = useState(false);
  const [stopId, setStopId] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [splitType, setSplitType] = useState<SplitType>('equal');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [overrideIds, setOverrideIds] = useState<string[]>([]);
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [pctInputs, setPctInputs] = useState<Record<string, string>>({});
  const [shareWeights, setShareWeights] = useState<Record<string, number>>({});

  const [saving, setSaving] = useState(false);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Initialize form whenever drawer opens
  useEffect(() => {
    if (!open) return;
    setConflictMsg(null);
    setFormError(null);

    if (editingExpense) {
      setTitle(editingExpense.title);
      const isFx = Boolean(
        editingExpense.original_currency &&
          editingExpense.original_currency !== baseCurrency &&
          editingExpense.original_amount_cents != null
      );
      setUseForeignCurrency(isFx);
      setOrigCurrency(isFx ? editingExpense.original_currency! : baseCurrency);
      setFxRateInput(String(isFx ? editingExpense.fx_rate || 1 : 1));
      setAmountInput(
        isFx
          ? minorToInputString(editingExpense.original_amount_cents!, editingExpense.original_currency!)
          : minorToInputString(editingExpense.amount_cents, baseCurrency)
      );
      setCategory(editingExpense.category);
      setSpentOn(editingExpense.spent_on.slice(0, 10));
      setHasExplicitTime(Boolean(editingExpense.has_explicit_time));
      if (editingExpense.spent_at) {
        const d = new Date(editingExpense.spent_at);
        setSpentTime(
          `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
        );
      } else {
        setSpentTime('12:00');
      }
      setPayerId(editingExpense.payer_id);
      setIsFixed(editingExpense.is_fixed);
      setStopId(editingExpense.stop_id ?? '');
      setNotes(editingExpense.notes ?? '');
      setSplitType(editingExpense.split_type);

      const ids = editingExpense.splits.map((s) => s.member_id);
      setSelectedIds(ids);
      setOverrideIds(editingExpense.splits.filter((s) => s.override).map((s) => s.member_id));

      const ex: Record<string, string> = {};
      const pc: Record<string, string> = {};
      const sh: Record<string, number> = {};
      for (const m of members) {
        const sp = editingExpense.splits.find((s) => s.member_id === m.id);
        ex[m.id] = sp ? minorToInputString(sp.share_cents, baseCurrency) : '';
        if (sp && editingExpense.split_type === 'percentage') {
          pc[m.id] =
            sp.weight != null
              ? String(sp.weight)
              : editingExpense.amount_cents > 0
                ? String(Math.round((sp.share_cents / editingExpense.amount_cents) * 1000) / 10)
                : '0';
        } else {
          pc[m.id] = sp && ids.length > 0 ? String(Math.round((100 / ids.length) * 10) / 10) : '0';
        }
        sh[m.id] = sp && editingExpense.split_type === 'shares' && sp.weight != null ? sp.weight : 1;
      }
      setExactInputs(ex);
      setPctInputs(pc);
      setShareWeights(sh);
    } else {
      const initDate = defaultTripDate(trip);
      const nowIso = new Date().toISOString();
      const today = isoToLocalDate(nowIso);
      // If a member left today, enable explicit time automatically so expenses right after leaving auto-exclude them!
      const anyoneLeftToday = members.some((m) => m.left_at && isoToLocalDate(m.left_at) === initDate && initDate === today);

      setTitle('');
      setAmountInput('');
      setUseForeignCurrency(false);
      setOrigCurrency(baseCurrency === 'USD' ? 'EUR' : 'USD');
      setFxRateInput(String(getSuggestedFxRate(baseCurrency === 'USD' ? 'EUR' : 'USD', baseCurrency)));
      setCategory(defaultIsFixed ? 'stay' : 'food');
      setSpentOn(initDate);
      setHasExplicitTime(anyoneLeftToday);
      setSpentTime(nowTimeString());
      setPayerId(currentMember?.id || members[0]?.id || '');
      setIsFixed(defaultIsFixed);
      setStopId(defaultStopId ?? '');
      setNotes('');
      setSplitType('equal');
      setOverrideIds([]);

      const eligible = members
        .filter((m) => checkMemberEligibility(m, initDate, anyoneLeftToday ? nowIso : null, anyoneLeftToday, trip.start_date).eligible)
        .map((m) => m.id);
      const initSelected = eligible.length > 0 ? eligible : members.map((m) => m.id);
      setSelectedIds(initSelected);

      const ex: Record<string, string> = {};
      const pc: Record<string, string> = {};
      const sh: Record<string, number> = {};
      const eqPct = initSelected.length > 0 ? (100 / initSelected.length).toFixed(1) : '0';
      for (const m of members) {
        ex[m.id] = '';
        pc[m.id] = initSelected.includes(m.id) ? eqPct : '0';
        sh[m.id] = 1;
      }
      setExactInputs(ex);
      setPctInputs(pc);
      setShareWeights(sh);
    }
  }, [open, editingExpense, trip, members, currentMember, baseCurrency, defaultStopId, defaultIsFixed]);

  const spentAtIso = useMemo(() => {
    if (!spentOn) return null;
    const t = hasExplicitTime && spentTime ? spentTime : '12:00';
    const d = new Date(`${spentOn}T${t}:00`);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }, [spentOn, spentTime, hasExplicitTime]);

  // Compute live eligibility map for every member on the selected date/time
  const eligibilityMap = useMemo(() => {
    const map: Record<string, ReturnType<typeof checkMemberEligibility>> = {};
    for (const m of members) {
      map[m.id] = checkMemberEligibility(m, spentOn, spentAtIso, hasExplicitTime, trip.start_date);
    }
    return map;
  }, [members, spentOn, spentAtIso, hasExplicitTime, trip.start_date]);

  // When date/time changes on a NEW expense, re-apply default eligibility automatically!
  const handleDateOrTimeChange = (nextDate: string, nextTime: string, nextExplicit: boolean) => {
    setSpentOn(nextDate);
    setSpentTime(nextTime);
    setHasExplicitTime(nextExplicit);
    if (!editingExpense) {
      const iso = nextDate
        ? (() => {
            const d = new Date(`${nextDate}T${nextExplicit && nextTime ? nextTime : '12:00'}:00`);
            return Number.isNaN(d.getTime()) ? null : d.toISOString();
          })()
        : null;
      const nextEligible = members
        .filter((m) => checkMemberEligibility(m, nextDate, iso, nextExplicit, trip.start_date).eligible)
        .map((m) => m.id);
      setSelectedIds(nextEligible);
      setOverrideIds([]);
      // Update default equal percentages
      if (nextEligible.length > 0) {
        const pc: Record<string, string> = {};
        const eq = (100 / nextEligible.length).toFixed(1);
        for (const m of members) pc[m.id] = nextEligible.includes(m.id) ? eq : '0';
        setPctInputs(pc);
      }
    }
  };

  // Compute deterministic base-currency minor units
  const origAmountCents = useMemo(
    () => parseMoneyToMinor(amountInput, useForeignCurrency ? origCurrency : baseCurrency),
    [amountInput, useForeignCurrency, origCurrency, baseCurrency]
  );

  const fxRate = useMemo(() => {
    const n = parseFloat(fxRateInput);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }, [fxRateInput]);

  const totalCents = useMemo(() => {
    if (!useForeignCurrency || origCurrency === baseCurrency) {
      return parseMoneyToMinor(amountInput, baseCurrency);
    }
    const origDecimals = getCurrencyMeta(origCurrency).decimals;
    const baseDecimals = baseMeta.decimals;
    const origMajor = origAmountCents / 10 ** origDecimals;
    return Math.round(origMajor * fxRate * 10 ** baseDecimals);
  }, [useForeignCurrency, origCurrency, baseCurrency, amountInput, origAmountCents, fxRate, baseMeta.decimals]);

  // Compute deterministic splits based on selected splitType
  const computed = useMemo(() => {
    const activeIds = selectedIds.filter((id) => members.some((m) => m.id === id));
    if (splitType === 'equal') {
      const { shares, remainderCount } = calculateEqualSplit(totalCents, activeIds);
      const rows: SplitDraftInput[] = activeIds.map((id) => ({
        member_id: id,
        share_cents: shares[id] ?? 0,
        override: !eligibilityMap[id]?.eligible && overrideIds.includes(id),
      }));
      return { rows, shares, remainderCount, pctSum: 100 };
    }

    if (splitType === 'exact') {
      const shares: Record<string, number> = {};
      const rows: SplitDraftInput[] = activeIds.map((id) => {
        const c = parseMoneyToMinor(exactInputs[id] ?? '0', baseCurrency);
        shares[id] = c;
        return {
          member_id: id,
          share_cents: c,
          override: !eligibilityMap[id]?.eligible && overrideIds.includes(id),
        };
      });
      return { rows, shares, remainderCount: 0, pctSum: 100 };
    }

    if (splitType === 'percentage') {
      const weights = activeIds.map((id) => ({
        memberId: id,
        weight: Math.max(0, parseFloat(pctInputs[id] ?? '0') || 0),
      }));
      const pctSum = Math.round(weights.reduce((acc, w) => acc + w.weight, 0) * 100) / 100;
      const { shares, remainderCount } = calculateProportionalSplit(totalCents, weights);
      const rows: SplitDraftInput[] = activeIds.map((id) => ({
        member_id: id,
        share_cents: shares[id] ?? 0,
        override: !eligibilityMap[id]?.eligible && overrideIds.includes(id),
        weight: Math.max(0, parseFloat(pctInputs[id] ?? '0') || 0),
      }));
      return { rows, shares, remainderCount, pctSum };
    }

    // Weighted shares
    const weights = activeIds.map((id) => ({
      memberId: id,
      weight: Math.max(0, shareWeights[id] ?? 1),
    }));
    const { shares, remainderCount } = calculateProportionalSplit(totalCents, weights);
    const rows: SplitDraftInput[] = activeIds.map((id) => ({
      member_id: id,
      share_cents: shares[id] ?? 0,
      override: !eligibilityMap[id]?.eligible && overrideIds.includes(id),
      weight: Math.max(0, shareWeights[id] ?? 1),
    }));
    return { rows, shares, remainderCount, pctSum: 100 };
  }, [
    selectedIds,
    members,
    splitType,
    totalCents,
    eligibilityMap,
    overrideIds,
    exactInputs,
    pctInputs,
    shareWeights,
    baseCurrency,
  ]);

  const sumCheck = useMemo(
    () => validateSplitsSum(totalCents, computed.rows),
    [totalCents, computed.rows]
  );

  const ineligibleMembers = useMemo(
    () => members.filter((m) => !eligibilityMap[m.id]?.eligible),
    [members, eligibilityMap]
  );

  const toggleMember = (member: Member) => {
    const elig = eligibilityMap[member.id];
    const isSelected = selectedIds.includes(member.id);

    if (!elig.eligible && !isSelected) {
      if (!isAdmin) {
        onToast('info', `${member.name} (${elig.label}) can only be included by a Trip Admin.`);
        return;
      }
      setSelectedIds((prev) => [...prev, member.id]);
      setOverrideIds((prev) => (prev.includes(member.id) ? prev : [...prev, member.id]));
      return;
    }

    if (isSelected) {
      setSelectedIds((prev) => prev.filter((id) => id !== member.id));
      setOverrideIds((prev) => prev.filter((id) => id !== member.id));
    } else {
      setSelectedIds((prev) => [...prev, member.id]);
    }
  };

  const distributeEquallyIntoExact = () => {
    const { shares } = calculateEqualSplit(totalCents, selectedIds);
    const next: Record<string, string> = { ...exactInputs };
    selectedIds.forEach((id) => {
      next[id] = minorToInputString(shares[id] ?? 0, baseCurrency);
    });
    setExactInputs(next);
  };

  const distributeEquallyIntoPct = () => {
    if (selectedIds.length === 0) return;
    const base = Math.floor((10000 / selectedIds.length)) / 100;
    const next: Record<string, string> = {};
    let rem = Math.round((100 - base * selectedIds.length) * 100);
    selectedIds.forEach((id) => {
      const add = rem > 0 ? 0.01 : 0;
      if (rem > 0) rem -= 1;
      next[id] = (base + add).toFixed(2).replace(/\.00$/, '');
    });
    setPctInputs(next);
  };

  const handleSubmit = async (e: React.FormEvent, forceOverwrite = false) => {
    e.preventDefault();
    setFormError(null);
    setConflictMsg(null);

    if (!title.trim()) {
      setFormError('Enter a short title for this expense.');
      return;
    }
    if (totalCents <= 0) {
      setFormError('Enter an amount greater than zero.');
      return;
    }
    if (!payerId) {
      setFormError('Select who paid for this expense.');
      return;
    }
    if (computed.rows.length === 0) {
      setFormError('Select at least one person to split this expense among.');
      return;
    }
    if (splitType === 'percentage' && Math.abs(computed.pctSum - 100) > 0.05) {
      setFormError(`Percentages currently add up to ${computed.pctSum}%. They must equal 100%.`);
      return;
    }
    if (!sumCheck.valid) {
      setFormError(
        sumCheck.diffCents > 0
          ? `Split amounts are short by ${formatMoney(sumCheck.diffCents, baseCurrency)}.`
          : `Split amounts exceed total by ${formatMoney(Math.abs(sumCheck.diffCents), baseCurrency)}.`
      );
      return;
    }

    setSaving(true);
    try {
      await saveExpenseWithSplits({
        expenseId: editingExpense?.id ?? null,
        tripId: trip.id,
        title,
        amountCents: totalCents,
        category,
        spentOn,
        spentAt: spentAtIso,
        hasExplicitTime,
        payerId,
        splitType,
        isFixed,
        stopId: stopId || null,
        notes: notes || null,
        originalCurrency: useForeignCurrency && origCurrency !== baseCurrency ? origCurrency : null,
        originalAmountCents: useForeignCurrency && origCurrency !== baseCurrency ? origAmountCents : null,
        fxRate: useForeignCurrency && origCurrency !== baseCurrency ? fxRate : 1,
        actorMemberId: currentMember?.id ?? null,
        actorName: currentMember?.name ?? 'Member',
        expectedVersion: editingExpense && !forceOverwrite ? editingExpense.version : null,
        splits: computed.rows,
      });

      onToast(
        'success',
        editingExpense
          ? `Updated "${title.trim()}" (${formatMoney(totalCents, baseCurrency)}).`
          : `Added "${title.trim()}" (${formatMoney(totalCents, baseCurrency)}).`
      );
      onClose();
      await onSaved();
    } catch (err) {
      if (err instanceof ConflictError) {
        setConflictMsg(err.message);
      } else {
        setFormError(err instanceof Error ? err.message : 'Could not save expense.');
      }
    } finally {
      setSaving(false);
    }
  };

  const dayNum = getTripDayNumber(spentOn, trip.start_date);
  const inputSymbol = getCurrencyMeta(useForeignCurrency ? origCurrency : baseCurrency).symbol;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editingExpense ? 'Edit Expense' : isFixed ? 'Add Fixed Upfront Cost' : 'Add Expense'}
      subtitle={
        editingExpense
          ? `v${editingExpense.version} · atomic ACID transaction with exact penny check`
          : 'Auto-applies late-joiner & early-leaver fairness'
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 pb-6">
        {conflictMsg && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 space-y-2">
            <div className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>Simultaneous Edit Conflict</span>
            </div>
            <p>{conflictMsg}</p>
            <div className="flex gap-2">
              <Button
                type="button"
                size="xs"
                variant="secondary"
                onClick={async () => {
                  await onSaved();
                  onClose();
                }}
              >
                Reload Latest
              </Button>
              <Button
                type="button"
                size="xs"
                onClick={(e) => void handleSubmit(e, true)}
              >
                Overwrite with Mine
              </Button>
            </div>
          </div>
        )}

        {formError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{formError}</span>
          </div>
        )}

        {/* Huge Quick Amount Entry */}
        <div className="rounded-2xl border border-sandstone bg-alabaster p-4">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-stonewarm">
              Amount ({useForeignCurrency ? origCurrency : baseCurrency})
            </label>
            <button
              type="button"
              onClick={() => {
                const next = !useForeignCurrency;
                setUseForeignCurrency(next);
                if (next) {
                  const defaultFxCurr = baseCurrency === 'USD' ? 'EUR' : 'USD';
                  setOrigCurrency(defaultFxCurr);
                  setFxRateInput(String(getSuggestedFxRate(defaultFxCurr, baseCurrency)));
                }
              }}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors',
                useForeignCurrency
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                  : 'border-sandstone bg-white text-stonewarm hover:text-ink'
              )}
            >
              <Globe className="w-3 h-3" />
              {useForeignCurrency ? 'Foreign FX On' : 'Foreign currency?'}
            </button>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-stonewarm">{inputSymbol}</span>
            <input
              type="text"
              inputMode="decimal"
              autoFocus
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0.00"
              className="w-full bg-transparent font-mono text-3xl font-bold text-ink tabular-nums placeholder:text-sanddark focus:outline-none"
            />
          </div>

          {useForeignCurrency && (
            <div className="mt-3 pt-3 border-t border-sandstone grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="text-[10px] font-semibold text-stonewarm uppercase">Paid Currency</label>
                <select
                  value={origCurrency}
                  onChange={(e) => {
                    const code = e.target.value;
                    setOrigCurrency(code);
                    setFxRateInput(String(getSuggestedFxRate(code, baseCurrency)));
                  }}
                  className="mt-0.5 w-full rounded-lg border border-sandstone bg-white px-2.5 py-1.5 text-xs font-medium text-ink"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol}) — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-stonewarm uppercase">
                  1 {origCurrency} = ? {baseCurrency}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  value={fxRateInput}
                  onChange={(e) => setFxRateInput(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-sandstone bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-ink"
                />
              </div>
              <div className="col-span-2 flex items-center justify-between rounded-lg bg-white border border-sandstone px-2.5 py-1.5 text-xs">
                <span className="text-stonewarm">Locked base amount ({baseCurrency}):</span>
                <strong className="font-mono tabular-nums text-ink">
                  {formatMoney(totalCents, baseCurrency, { alwaysShowDecimals: true })}
                </strong>
              </div>
            </div>
          )}
        </div>

        {/* Title */}
        <div>
          <label className="block text-xs font-semibold text-ink mb-1">What was it for? *</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Dinner at Chokhi Dhani, Jaipur hotel, Scooter rental..."
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3.5 py-2.5 text-sm text-ink placeholder:text-stonewarm/70 focus:border-terra-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-terra-500/20"
          />
        </div>

        {/* Category Pills */}
        <div>
          <label className="block text-xs font-semibold text-ink mb-1.5">Category</label>
          <div className="grid grid-cols-3 gap-1.5">
            {CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  style={
                    active
                      ? { backgroundColor: c.bg, borderColor: c.color, color: c.text }
                      : undefined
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

        {/* Date, Optional Time & Fixed Cost Toggle */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-ink">
                Date {dayNum && dayNum > 0 ? <span className="text-terra-600 font-normal">· Day {dayNum}</span> : ''}
              </label>
              <button
                type="button"
                onClick={() => handleDateOrTimeChange(spentOn, spentTime, !hasExplicitTime)}
                className="text-[10px] font-medium text-stonewarm hover:text-terra-600 inline-flex items-center gap-0.5"
              >
                <Clock className="w-2.5 h-2.5" />
                {hasExplicitTime ? 'Hide time' : '+ Time'}
              </button>
            </div>
            <div className="flex gap-1.5">
              <input
                type="date"
                required
                value={spentOn}
                onChange={(e) => handleDateOrTimeChange(e.target.value, spentTime, hasExplicitTime)}
                className="flex-1 rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
              />
              {hasExplicitTime && (
                <input
                  type="time"
                  value={spentTime}
                  onChange={(e) => handleDateOrTimeChange(spentOn, e.target.value, true)}
                  className="w-24 rounded-xl border border-sandstone bg-alabaster px-2 py-2 text-xs font-mono text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
                />
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Linked Stop (optional)</label>
            <select
              value={stopId}
              onChange={(e) => setStopId(e.target.value)}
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

        {/* Fixed / Inherent Upfront Cost Switch */}
        <label className="flex items-center justify-between gap-3 rounded-xl border border-sandstone bg-alabaster/70 px-3.5 py-2.5 cursor-pointer hover:bg-linen/60 transition-colors">
          <div className="flex items-center gap-2.5">
            <BookmarkCheck className={cn('w-4 h-4 shrink-0', isFixed ? 'text-amber-600' : 'text-stonewarm')} />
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
            onChange={(e) => setIsFixed(e.target.checked)}
            className="h-4 w-4 accent-terra-600 rounded"
          />
        </label>

        {/* Paid By */}
        <div>
          <label className="block text-xs font-semibold text-ink mb-1.5">Paid By *</label>
          <div className="flex flex-wrap gap-1.5">
            {members.map((m) => {
              const active = payerId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPayerId(m.id)}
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

        {/* Split Type Segmented Control */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-ink">Split Method</label>
            {splitType === 'exact' && totalCents > 0 && selectedIds.length > 0 && (
              <button
                type="button"
                onClick={distributeEquallyIntoExact}
                className="text-[11px] font-medium text-terra-600 hover:underline"
              >
                Auto-fill equally
              </button>
            )}
            {splitType === 'percentage' && selectedIds.length > 0 && (
              <button
                type="button"
                onClick={distributeEquallyIntoPct}
                className="text-[11px] font-medium text-terra-600 hover:underline"
              >
                Even %
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-sandstone bg-linen p-1">
            {(
              [
                { id: 'equal', label: 'Equal' },
                { id: 'exact', label: 'Exact' },
                { id: 'percentage', label: 'Percent %' },
                { id: 'shares', label: 'Shares ×' },
              ] as Array<{ id: SplitType; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSplitType(opt.id);
                  if (opt.id === 'exact' && totalCents > 0) {
                    const hasAny = selectedIds.some((id) => parseMoneyToMinor(exactInputs[id] || '', baseCurrency) > 0);
                    if (!hasAny) distributeEquallyIntoExact();
                  }
                }}
                className={cn(
                  'rounded-lg py-1.5 text-xs font-medium transition-all',
                  splitType === opt.id
                    ? 'bg-white text-ink shadow-sm font-semibold'
                    : 'text-stonewarm hover:text-ink'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Automatic Late-Joiner / Early-Leaver Fairness Callout */}
        {ineligibleMembers.length > 0 && (
          <div className="rounded-xl border border-tealdeep-600/20 bg-tealdeep-50/70 px-3 py-2.5 text-[11px] text-tealdeep-700 flex items-start gap-2">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <div>
              <strong>Fairness rule active:</strong>{' '}
              {ineligibleMembers.map((m) => `${m.name.split(' ')[0]} (${eligibilityMap[m.id].label})`).join(', ')}{' '}
              {ineligibleMembers.length === 1 ? 'is' : 'are'} excluded by default on this date.{' '}
              {isAdmin ? 'As Trip Admin, you may override below.' : 'Only a Trip Admin can override.'}
            </div>
          </div>
        )}

        {/* Participant Split Rows */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-stonewarm px-0.5">
            <span>
              Split among <strong className="text-ink">{selectedIds.length}</strong> of {members.length}
            </span>
            <button
              type="button"
              onClick={() => {
                const eligible = members
                  .filter((m) => eligibilityMap[m.id]?.eligible)
                  .map((m) => m.id);
                setSelectedIds(eligible);
                setOverrideIds([]);
              }}
              className="text-terra-600 hover:underline font-medium"
            >
              Select all eligible
            </button>
          </div>

          {members.map((m) => {
            const elig = eligibilityMap[m.id];
            const isSelected = selectedIds.includes(m.id);
            const isOverridden = !elig.eligible && isSelected;
            const shareCents = computed.shares[m.id] ?? 0;

            return (
              <div
                key={m.id}
                className={cn(
                  'flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition-all',
                  isOverridden
                    ? 'border-amber-300 bg-amber-50/70'
                    : isSelected
                      ? 'border-sandstone bg-white shadow-sm'
                      : 'border-sandstone/60 bg-alabaster/60 opacity-75'
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleMember(m)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                >
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                      isOverridden
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : isSelected
                          ? 'border-terra-600 bg-terra-600 text-white'
                          : !elig.eligible && !isAdmin
                            ? 'border-sanddark bg-linen text-stonewarm'
                            : 'border-sanddark bg-white'
                    )}
                  >
                    {isSelected ? (
                      <Check className="w-3 h-3 stroke-[3]" />
                    ) : !elig.eligible && !isAdmin ? (
                      <Lock className="w-2.5 h-2.5" />
                    ) : null}
                  </span>
                  <Avatar name={m.name} color={m.avatar_color} size="xs" dimmed={!isSelected} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink truncate flex items-center gap-1.5">
                      <span>{m.name}</span>
                      {m.id === payerId && (
                        <span className="text-[9px] font-bold uppercase tracking-wide text-tealdeep-700 bg-tealdeep-50 px-1.5 py-0.2 rounded-full">
                          Payer
                        </span>
                      )}
                    </div>
                    {!elig.eligible && (
                      <div className="text-[10px] text-amber-800 flex items-center gap-1">
                        {isOverridden ? (
                          <>
                            <ShieldAlert className="w-2.5 h-2.5" />
                            Admin override · {elig.label}
                          </>
                        ) : (
                          <span>
                            {elig.label}
                            {isAdmin ? ' · tap to override' : ''}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>

                {/* Right-side share input or live calculated readout */}
                {isSelected ? (
                  <div className="shrink-0 flex items-center gap-1.5">
                    {splitType === 'exact' && (
                      <>
                        <div className="relative">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-mono text-stonewarm">
                            {baseMeta.symbol}
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={exactInputs[m.id] ?? ''}
                            onChange={(e) =>
                              setExactInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                            }
                            placeholder="0"
                            className="w-24 rounded-lg border border-sandstone bg-alabaster pl-5 pr-2 py-1 text-right text-xs font-mono tabular-nums text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
                          />
                        </div>
                        {sumCheck.diffCents !== 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const cur = parseMoneyToMinor(exactInputs[m.id] ?? '0', baseCurrency);
                              const next = Math.max(0, cur + sumCheck.diffCents);
                              setExactInputs((prev) => ({
                                ...prev,
                                [m.id]: minorToInputString(next, baseCurrency),
                              }));
                            }}
                            title="Assign remaining difference to this person"
                            className="text-[10px] font-medium px-1.5 py-1 rounded bg-linen hover:bg-terra-100 text-terra-700"
                          >
                            Fit
                          </button>
                        )}
                      </>
                    )}

                    {splitType === 'percentage' && (
                      <div className="flex items-center gap-1.5">
                        <div className="relative">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            value={pctInputs[m.id] ?? ''}
                            onChange={(e) =>
                              setPctInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                            }
                            className="w-16 rounded-lg border border-sandstone bg-alabaster pl-2 pr-5 py-1 text-right text-xs font-mono tabular-nums text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
                          />
                          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-stonewarm">
                            %
                          </span>
                        </div>
                        <span className="w-16 text-right text-[11px] font-mono tabular-nums text-slatewarm">
                          {formatMoney(shareCents, baseCurrency)}
                        </span>
                      </div>
                    )}

                    {splitType === 'shares' && (
                      <div className="flex items-center gap-1.5">
                        <div className="inline-flex items-center rounded-lg border border-sandstone bg-alabaster">
                          <button
                            type="button"
                            onClick={() =>
                              setShareWeights((prev) => ({
                                ...prev,
                                [m.id]: Math.max(0.5, (prev[m.id] ?? 1) - 0.5),
                              }))
                            }
                            className="px-1.5 py-0.5 text-xs text-slatewarm hover:text-ink"
                          >
                            −
                          </button>
                          <span className="px-1.5 text-[11px] font-mono tabular-nums font-semibold text-ink">
                            {shareWeights[m.id] ?? 1}×
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setShareWeights((prev) => ({
                                ...prev,
                                [m.id]: (prev[m.id] ?? 1) + 0.5,
                              }))
                            }
                            className="px-1.5 py-0.5 text-xs text-slatewarm hover:text-ink"
                          >
                            +
                          </button>
                        </div>
                        <span className="w-16 text-right text-[11px] font-mono tabular-nums text-slatewarm">
                          {formatMoney(shareCents, baseCurrency)}
                        </span>
                      </div>
                    )}

                    {splitType === 'equal' && (
                      <span className="text-xs font-mono font-semibold tabular-nums text-ink">
                        {formatMoney(shareCents, baseCurrency)}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-[11px] text-stonewarm shrink-0">
                    {!elig.eligible && isAdmin ? (
                      <Badge tone="amber" className="text-[10px]">
                        Override
                      </Badge>
                    ) : (
                      'Excluded'
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Exact Integer Rounding Proof Bar */}
        {totalCents > 0 && (
          <div
            className={cn(
              'rounded-xl border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2',
              sumCheck.valid && (splitType !== 'percentage' || Math.abs(computed.pctSum - 100) <= 0.05)
                ? 'border-emerald-200 bg-tealdeep-50/60 text-tealdeep-700'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            )}
          >
            <span className="font-mono tabular-nums font-semibold">
              Sum: {formatMoney(sumCheck.sumCents, baseCurrency, { alwaysShowDecimals: true })} /{' '}
              {formatMoney(totalCents, baseCurrency, { alwaysShowDecimals: true })}
              {splitType === 'percentage' ? ` (${computed.pctSum}%)` : ''}
            </span>
            <span className="text-[11px]">
              {sumCheck.valid && (splitType !== 'percentage' || Math.abs(computed.pctSum - 100) <= 0.05) ? (
                computed.remainderCount > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    Exact +{computed.remainderCount} minor unit{computed.remainderCount > 1 ? 's' : ''} balanced
                  </span>
                ) : (
                  'Exact match ✓'
                )
              ) : splitType === 'percentage' && Math.abs(computed.pctSum - 100) > 0.05 ? (
                `${(100 - computed.pctSum).toFixed(1)}% remaining`
              ) : sumCheck.diffCents > 0 ? (
                `${formatMoney(sumCheck.diffCents, baseCurrency, { alwaysShowDecimals: true })} left`
              ) : (
                `${formatMoney(Math.abs(sumCheck.diffCents), baseCurrency, { alwaysShowDecimals: true })} over`
              )}
            </span>
          </div>
        )}

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-ink mb-1">Notes / Receipt Ref (optional)</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Booking ID, bill split note..."
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-sandstone">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              saving ||
              totalCents <= 0 ||
              !sumCheck.valid ||
              (splitType === 'percentage' && Math.abs(computed.pctSum - 100) > 0.05)
            }
          >
            {saving
              ? 'Saving…'
              : editingExpense
                ? 'Save Changes'
                : `Add ${totalCents > 0 ? formatMoney(totalCents, baseCurrency) : 'Expense'}`}
          </Button>
        </div>
      </form>
    </Drawer>
  );
};
