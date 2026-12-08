import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Info,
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
import { getSuggestedFxRate } from '../lib/constants';
import { computeDraftSplitShares, convertAmountToBaseMinor } from '../lib/expenseSplitLogic';
import {
  calculateEqualSplit,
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
import { Button, Drawer, cn } from './ui';
import { ExpenseAmountCard } from './expenses/ExpenseAmountCard';
import { ExpenseMetaFields } from './expenses/ExpenseMetaFields';
import { RoundingProofBar } from './expenses/RoundingProofBar';
import { SplitParticipantRow } from './expenses/SplitParticipantRow';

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

  // Compute deterministic base-currency minor units via shared expenseSplitLogic helper
  const conversion = useMemo(
    () =>
      convertAmountToBaseMinor(
        amountInput,
        useForeignCurrency ? origCurrency : baseCurrency,
        baseCurrency,
        fxRateInput
      ),
    [amountInput, useForeignCurrency, origCurrency, baseCurrency, fxRateInput]
  );
  const origAmountCents = conversion.origCents;
  const fxRate = conversion.rate > 0 ? conversion.rate : 1;
  const totalCents = conversion.baseCents;

  // Compute deterministic splits via shared expenseSplitLogic helper (zero duplicated math)
  const computed = useMemo(() => {
    const activeIds = selectedIds.filter((id) => members.some((m) => m.id === id));
    const shareInputStrings: Record<string, string> = {};
    for (const id of activeIds) {
      shareInputStrings[id] = String(Math.max(0, shareWeights[id] ?? 1));
    }
    const draft = computeDraftSplitShares({
      splitType,
      totalCents,
      selectedIds: activeIds,
      baseCurrency,
      exactInputs,
      pctInputs,
      shareInputs: shareInputStrings,
    });
    const rows: SplitDraftInput[] = activeIds.map((id) => ({
      member_id: id,
      share_cents: draft.shares[id] ?? 0,
      override: !eligibilityMap[id]?.eligible && overrideIds.includes(id),
      ...(splitType === 'percentage'
        ? { weight: Math.max(0, parseFloat(pctInputs[id] ?? '0') || 0) }
        : splitType === 'shares'
          ? { weight: Math.max(0, shareWeights[id] ?? 1) }
          : {}),
    }));
    return {
      rows,
      shares: draft.shares,
      remainderCount: draft.remainderCount,
      pctSum: splitType === 'percentage' ? draft.pctSum : 100,
    };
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

        <ExpenseAmountCard
          amountInput={amountInput}
          inputSymbol={inputSymbol}
          baseCurrency={baseCurrency}
          origCurrency={origCurrency}
          useForeignCurrency={useForeignCurrency}
          fxRateInput={fxRateInput}
          totalCents={totalCents}
          onAmountChange={setAmountInput}
          onToggleForeignCurrency={(next) => {
            setUseForeignCurrency(next);
            if (next) {
              const defaultFxCurr = baseCurrency === 'USD' ? 'EUR' : 'USD';
              setOrigCurrency(defaultFxCurr);
              setFxRateInput(String(getSuggestedFxRate(defaultFxCurr, baseCurrency)));
            }
          }}
          onOrigCurrencyChange={(code, rate) => {
            setOrigCurrency(code);
            setFxRateInput(rate);
          }}
          onFxRateChange={setFxRateInput}
        />

        <ExpenseMetaFields
          title={title}
          category={category}
          spentOn={spentOn}
          spentTime={spentTime}
          hasExplicitTime={hasExplicitTime}
          dayNum={dayNum}
          stopId={stopId}
          orderedStops={orderedStops}
          isFixed={isFixed}
          payerId={payerId}
          members={members}
          onTitleChange={setTitle}
          onCategoryChange={setCategory}
          onDateOrTimeChange={handleDateOrTimeChange}
          onStopChange={setStopId}
          onFixedChange={setIsFixed}
          onPayerChange={setPayerId}
        />

        {/* Split Type Segmented Control */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span id="expensed-split-method-102" className="text-xs font-semibold text-ink">Split Method</span>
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

          {members.map((m) => (
            <SplitParticipantRow
              key={m.id}
              member={m}
              elig={eligibilityMap[m.id]}
              isSelected={selectedIds.includes(m.id)}
              isAdmin={isAdmin}
              isPayer={m.id === payerId}
              splitType={splitType}
              shareCents={computed.shares[m.id] ?? 0}
              baseCurrency={baseCurrency}
              currencySymbol={baseMeta.symbol}
              diffCents={sumCheck.diffCents}
              exactValue={exactInputs[m.id] ?? ''}
              pctValue={pctInputs[m.id] ?? ''}
              shareWeight={shareWeights[m.id] ?? 1}
              onToggle={toggleMember}
              onExactChange={(val) => setExactInputs((prev) => ({ ...prev, [m.id]: val }))}
              onPctChange={(val) => setPctInputs((prev) => ({ ...prev, [m.id]: val }))}
              onShareWeightChange={(w) => setShareWeights((prev) => ({ ...prev, [m.id]: w }))}
            />
          ))}
        </div>

        <RoundingProofBar
          totalCents={totalCents}
          sumCents={sumCheck.sumCents}
          diffCents={sumCheck.diffCents}
          valid={sumCheck.valid}
          splitType={splitType}
          pctSum={computed.pctSum}
          remainderCount={computed.remainderCount}
          baseCurrency={baseCurrency}
        />

        {/* Notes */}
        <div>
          <label htmlFor="expensed-notes-receipt-ref-option-101" className="block text-xs font-semibold text-ink mb-1">Notes / Receipt Ref (optional)</label>
          <input id="expensed-notes-receipt-ref-option-101"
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
