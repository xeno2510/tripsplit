import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckSquare,
  Copy,
  Crown,
  Lock,
  Plus,
  QrCode,
  RotateCcw,
  Settings,
  Square,
  Trash2,
  Unlock,
  UserCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import type {
  ActivityLog,
  ChecklistCategory,
  ChecklistItem,
  Member,
  MemberRole,
  Trip,
} from '../types';
import { CHECKLIST_CATEGORIES, CURRENCIES } from '../lib/constants';
import {
  formatDateTime,
  getTripDayNumber,
  isoToLocalDate,
  minorToInputString,
  parseMoneyToMinor,
} from '../lib/math';
import {
  addChecklistItem,
  deleteChecklistItem,
  joinOrAddMember,
  removeMember,
  resetDemoTrip,
  toggleChecklistItem,
  updateMember,
  updateTripSettings,
} from '../lib/api';
import { Avatar, Badge, Button, Modal, cn } from './ui';

interface GroupTabProps {
  trip: Trip;
  members: Member[];
  checklist: ChecklistItem[];
  activity: ActivityLog[];
  currentMember: Member | null;
  onRefresh: () => Promise<void>;
  onSwitchMember: (memberId: string) => void;
  onOpenInvite: () => void;
  onOpenCloseModal: () => void;
  onNavigateTrip: (tripId: string) => void;
  onToast: (tone: 'success' | 'error' | 'info', msg: string) => void;
}

function toDatetimeLocal(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const GroupTab: React.FC<GroupTabProps> = ({
  trip,
  members,
  checklist,
  activity,
  currentMember,
  onRefresh,
  onSwitchMember,
  onOpenInvite,
  onOpenCloseModal,
  onNavigateTrip,
  onToast,
}) => {
  const isAdmin = currentMember?.role === 'admin';
  const isClosed = trip.status === 'closed';
  const actorName = currentMember?.name ?? 'Member';
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  // Add member modal (great for adding friends or simulating late joiners!)
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<MemberRole>('member');
  const [newJoinAt, setNewJoinAt] = useState(toDatetimeLocal(new Date().toISOString()));
  const [newUpi, setNewUpi] = useState('');
  const [newNote, setNewNote] = useState('');
  const [adding, setAdding] = useState(false);

  // Mark member left modal
  const [leavingMember, setLeavingMember] = useState<Member | null>(null);
  const [leaveAt, setLeaveAt] = useState(toDatetimeLocal(new Date().toISOString()));
  const [savingLeave, setSavingLeave] = useState(false);

  // Edit member UPI / Profile modal
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [editUpi, setEditUpi] = useState('');
  const [editJoinAt, setEditJoinAt] = useState('');
  const [editNote, setEditNote] = useState('');

  // Checklist input
  const [checkTitle, setCheckTitle] = useState('');
  const [checkCat, setCheckCat] = useState<ChecklistCategory>('packing');
  const [checkAssignee, setCheckAssignee] = useState('');

  // Trip Settings form (Admin)
  const [setName, setSetName] = useState(trip.name);
  const [setStart, setSetStart] = useState(trip.start_date ?? '');
  const [setEnd, setSetEnd] = useState(trip.end_date ?? '');
  const [setCurrency, setSetCurrency] = useState(trip.currency);
  const [setBudget, setSetBudget] = useState(
    trip.budget_cents != null ? minorToInputString(trip.budget_cents, trip.currency) : ''
  );
  const [setDesc, setSetDesc] = useState(trip.description ?? '');
  const [savingSettings, setSavingSettings] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);

  const shareLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/join/${trip.join_code}`
      : `/join/${trip.join_code}`;

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    try {
      const joinIso = newJoinAt ? new Date(newJoinAt).toISOString() : new Date().toISOString();
      await joinOrAddMember({
        tripId: trip.id,
        name: newName,
        role: isAdmin ? newRole : 'member',
        joinedAt: joinIso,
        upiId: newUpi,
        note: newNote,
        existingCount: members.length,
        actorName,
      });
      onToast(
        'success',
        `${newName.trim()} joined (recorded join time: ${formatDateTime(joinIso)}).`
      );
      setAddOpen(false);
      setNewName('');
      setNewUpi('');
      setNewNote('');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not add member.');
    } finally {
      setAdding(false);
    }
  };

  const handleConfirmLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leavingMember) return;
    setSavingLeave(true);
    try {
      const iso = leaveAt ? new Date(leaveAt).toISOString() : new Date().toISOString();
      await updateMember(
        trip.id,
        leavingMember.id,
        { left_at: iso },
        actorName,
        `marked ${leavingMember.name} as left/inactive from ${formatDateTime(iso)}`,
        'member_left'
      );
      onToast(
        'info',
        `${leavingMember.name} marked left from ${formatDateTime(iso)}. Excluded from later expenses.`
      );
      setLeavingMember(null);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to update member status.');
    } finally {
      setSavingLeave(false);
    }
  };

  const handleReactivate = async (m: Member) => {
    try {
      await updateMember(
        trip.id,
        m.id,
        { left_at: null },
        actorName,
        `reactivated ${m.name} on the trip`,
        'member_updated'
      );
      onToast('success', `${m.name} is active again.`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to reactivate member.');
    }
  };

  const handleToggleRole = async (m: Member) => {
    const adminCount = members.filter((x) => x.role === 'admin').length;
    if (m.role === 'admin' && adminCount <= 1) {
      onToast('error', 'A trip must have at least one Trip Admin.');
      return;
    }
    const nextRole: MemberRole = m.role === 'admin' ? 'member' : 'admin';
    try {
      await updateMember(
        trip.id,
        m.id,
        { role: nextRole },
        actorName,
        `changed ${m.name}'s role to ${nextRole === 'admin' ? 'Trip Admin' : 'Member'}`
      );
      onToast('success', `${m.name} is now a ${nextRole === 'admin' ? 'Trip Admin' : 'Member'}.`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const handleRemoveMember = async (m: Member) => {
    const adminCount = members.filter((x) => x.role === 'admin').length;
    if (m.role === 'admin' && adminCount <= 1) {
      onToast('error', 'Cannot remove the last Trip Admin.');
      return;
    }
    if (!window.confirm(`Remove ${m.name} from this trip?`)) return;
    try {
      await removeMember(trip.id, m.id, m.name, actorName);
      onToast('info', `Removed ${m.name}.`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not remove member.');
    }
  };

  const handleSaveMemberEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    try {
      const patch: Partial<Pick<Member, 'upi_id' | 'note' | 'joined_at'>> = {
        upi_id: editUpi.trim() || null,
        note: editNote.trim() || null,
      };
      if (isAdmin && editJoinAt) {
        patch.joined_at = new Date(editJoinAt).toISOString();
      }
      await updateMember(
        trip.id,
        editingMember.id,
        patch,
        actorName,
        `updated profile details for ${editingMember.name}`
      );
      onToast('success', `Saved ${editingMember.name}'s details.`);
      setEditingMember(null);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to update profile.');
    }
  };

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkTitle.trim()) return;
    try {
      await addChecklistItem({
        tripId: trip.id,
        title: checkTitle,
        category: checkCat,
        assignedMemberId: checkAssignee || null,
      });
      setCheckTitle('');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to add checklist item.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingSettings(true);
    try {
      const budgetCents = setBudget.trim() ? parseMoneyToMinor(setBudget, setCurrency) : null;
      await updateTripSettings(
        trip.id,
        {
          name: setName.trim() || trip.name,
          start_date: setStart || null,
          end_date: setEnd || null,
          currency: setCurrency,
          budget_cents: budgetCents && budgetCents > 0 ? budgetCents : null,
          description: setDesc.trim() || null,
        },
        actorName,
        'updated trip settings'
      );
      onToast('success', 'Trip settings saved & synced.');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not update settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleReopen = async () => {
    try {
      await updateTripSettings(
        trip.id,
        { status: 'active', closed_at: null },
        actorName,
        'reopened the trip for new edits'
      );
      onToast('success', 'Trip reopened.');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to reopen.');
    }
  };

  const handleResetDemo = async () => {
    if (trip.demo_slug !== 'rajasthan-demo' && trip.demo_slug !== 'goa-demo') return;
    if (!window.confirm('Reset this demo trip back to its original seeded route, members, and expenses?')) {
      return;
    }
    setResettingDemo(true);
    try {
      const newId = await resetDemoTrip(trip.demo_slug);
      onToast('success', 'Demo trip reset to pristine seeded state!');
      onNavigateTrip(newId);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to reset demo.');
    } finally {
      setResettingDemo(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Members + Checklist + Settings */}
      <div className="lg:col-span-7 space-y-6">
        {/* Members Roster */}
        <div className="rounded-2xl border border-sandstone bg-white p-5 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Trip Members ({members.length})
              </h2>
              <p className="text-xs text-stonewarm">
                Join & exit timestamps automatically govern expense split eligibility.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={onOpenInvite}>
                <QrCode className="w-3.5 h-3.5 text-terra-600" />
                Invite Link
              </Button>
              {!isClosed && (
                <Button
                  size="sm"
                  onClick={() => {
                    setNewJoinAt(toDatetimeLocal(new Date().toISOString()));
                    setAddOpen(true);
                  }}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Member
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {members.map((m) => {
              const joinDay = getTripDayNumber(isoToLocalDate(m.joined_at), trip.start_date);
              const leftDay = m.left_at
                ? getTripDayNumber(isoToLocalDate(m.left_at), trip.start_date)
                : null;
              const isMe = m.id === currentMember?.id;

              return (
                <div
                  key={m.id}
                  className={cn(
                    'rounded-xl border p-3.5 transition-colors',
                    m.left_at
                      ? 'border-rose-200/80 bg-rose-50/30'
                      : isMe
                        ? 'border-terra-300 bg-terra-50/30'
                        : 'border-sandstone bg-alabaster/60'
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <Avatar name={m.name} color={m.avatar_color} size="md" dimmed={Boolean(m.left_at)} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-ink">{m.name}</span>
                          {m.role === 'admin' ? (
                            <Badge tone="terra">
                              <Crown className="w-2.5 h-2.5" />
                              Trip Admin
                            </Badge>
                          ) : (
                            <Badge tone="neutral">Member</Badge>
                          )}
                          {isMe && <Badge tone="teal">Active View</Badge>}
                          {m.left_at && <Badge tone="rose">Left / Inactive</Badge>}
                        </div>
                        <div className="mt-1 text-[11px] text-stonewarm space-y-0.5">
                          <div>
                            Joined: <strong className="text-slatewarm">{formatDateTime(m.joined_at)}</strong>
                            {joinDay && joinDay > 1 && (
                              <span className="ml-1 text-amber-700 font-medium">(Day {joinDay} — Late joiner)</span>
                            )}
                          </div>
                          {m.left_at && (
                            <div className="text-rose-700">
                              Left: <strong>{formatDateTime(m.left_at)}</strong>
                              {leftDay && leftDay > 0 ? ` (Day ${leftDay})` : ''}
                            </div>
                          )}
                          {m.upi_id && (
                            <div className="font-mono text-[10px] text-slatewarm">UPI: {m.upi_id}</div>
                          )}
                          {m.note && <div className="italic">{m.note}</div>}
                        </div>
                      </div>
                    </div>

                    {/* Member Actions */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!isMe && (
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => onSwitchMember(m.id)}
                          title="Preview app as this member"
                        >
                          View as
                        </Button>
                      )}
                      {(isAdmin || isMe) && (
                        <Button
                          size="xs"
                          variant="secondary"
                          onClick={() => {
                            setEditingMember(m);
                            setEditUpi(m.upi_id ?? '');
                            setEditJoinAt(toDatetimeLocal(m.joined_at));
                            setEditNote(m.note ?? '');
                          }}
                        >
                          Edit
                        </Button>
                      )}
                      {isAdmin && !isClosed && (
                        <>
                          {m.left_at ? (
                            <Button
                              size="xs"
                              variant="teal"
                              onClick={() => void handleReactivate(m)}
                            >
                              <UserCheck className="w-3 h-3" />
                              Reactivate
                            </Button>
                          ) : (
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() => {
                                setLeavingMember(m);
                                setLeaveAt(toDatetimeLocal(new Date().toISOString()));
                              }}
                              title="Mark as left/inactive from a date & time"
                            >
                              <UserMinus className="w-3 h-3 text-rose-600" />
                              Mark Left
                            </Button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleToggleRole(m)}
                            className="p-1.5 rounded-lg text-stonewarm hover:bg-linen hover:text-terra-700 transition-colors"
                            title={m.role === 'admin' ? 'Demote to Member' : 'Promote to Trip Admin'}
                          >
                            <Crown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRemoveMember(m)}
                            className="p-1.5 rounded-lg text-stonewarm hover:bg-rose-50 hover:text-rose-600 transition-colors"
                            title="Remove member"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Collaborative Packing & Prep Checklist (Extra Feature!) */}
        <div className="rounded-2xl border border-sandstone bg-white p-5 shadow-card space-y-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-ink">
              Shared Packing & Prep Checklist
            </h3>
            <p className="text-xs text-stonewarm">
              Real-time synced checklist for bookings, IDs, tickets & gear.
            </p>
          </div>

          <form onSubmit={(e) => void handleAddChecklist(e)} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={checkTitle}
              onChange={(e) => setCheckTitle(e.target.value)}
              placeholder="Add item (e.g., Carry driving license, book boat)..."
              className="flex-1 min-w-[180px] rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
            />
            <select
              value={checkCat}
              onChange={(e) => setCheckCat(e.target.value as ChecklistCategory)}
              className="rounded-xl border border-sandstone bg-alabaster px-2.5 py-2 text-xs text-ink"
            >
              {CHECKLIST_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              value={checkAssignee}
              onChange={(e) => setCheckAssignee(e.target.value)}
              className="rounded-xl border border-sandstone bg-alabaster px-2.5 py-2 text-xs text-ink"
            >
              <option value="">Anyone</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name.split(' ')[0]}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm">
              <Plus className="w-3.5 h-3.5" />
              Add
            </Button>
          </form>

          <div className="space-y-1.5">
            {checklist.length === 0 ? (
              <p className="text-xs text-stonewarm py-4 text-center">
                No checklist items yet — add bookings or packing reminders above.
              </p>
            ) : (
              checklist.map((item) => {
                const assignee = item.assigned_member_id
                  ? memberMap.get(item.assigned_member_id)
                  : null;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-sandstone/70 bg-alabaster/50 px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={async () => {
                        await toggleChecklistItem(item.id, !item.is_done);
                        await onRefresh();
                      }}
                      className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
                    >
                      {item.is_done ? (
                        <CheckSquare className="w-4 h-4 text-tealdeep-600 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-sanddark shrink-0" />
                      )}
                      <span
                        className={cn(
                          'truncate font-medium',
                          item.is_done ? 'line-through text-stonewarm' : 'text-ink'
                        )}
                      >
                        {item.title}
                      </span>
                      <Badge tone="neutral" className="text-[9px] shrink-0">
                        {item.category}
                      </Badge>
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {assignee && (
                        <Avatar name={assignee.name} color={assignee.avatar_color} size="xs" />
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteChecklistItem(item.id);
                          await onRefresh();
                        }}
                        className="p-1 rounded text-stonewarm hover:text-rose-600"
                        aria-label="Delete item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Trip Settings (Admin Only) */}
        <div className="rounded-2xl border border-sandstone bg-white p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-terra-600" />
              <h3 className="font-display text-lg font-semibold text-ink">Trip Settings</h3>
            </div>
            {!isAdmin && <Badge tone="neutral">Admin only · switch role to edit</Badge>}
          </div>

          <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Trip Name</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={setName}
                onChange={(e) => setSetName(e.target.value)}
                className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Start Date</label>
                <input
                  type="date"
                  disabled={!isAdmin}
                  value={setStart}
                  onChange={(e) => setSetStart(e.target.value)}
                  className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">End Date</label>
                <input
                  type="date"
                  disabled={!isAdmin}
                  value={setEnd}
                  onChange={(e) => setSetEnd(e.target.value)}
                  className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink disabled:opacity-60"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Base Currency</label>
                <select
                  disabled={!isAdmin}
                  value={setCurrency}
                  onChange={(e) => setSetCurrency(e.target.value)}
                  className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink disabled:opacity-60"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol}) — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Target Group Budget ({setCurrency})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={!isAdmin}
                  value={setBudget}
                  onChange={(e) => setSetBudget(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Trip Description</label>
              <textarea
                rows={2}
                disabled={!isAdmin}
                value={setDesc}
                onChange={(e) => setSetDesc(e.target.value)}
                className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink disabled:opacity-60 resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-sandstone">
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin &&
                  (isClosed ? (
                    <Button type="button" size="sm" variant="secondary" onClick={() => void handleReopen()}>
                      <Unlock className="w-3.5 h-3.5" />
                      Reopen Trip
                    </Button>
                  ) : (
                    <Button type="button" size="sm" variant="secondary" onClick={onOpenCloseModal}>
                      <Lock className="w-3.5 h-3.5 text-terra-600" />
                      Close & Settle Trip
                    </Button>
                  ))}
                {(trip.demo_slug === 'rajasthan-demo' || trip.demo_slug === 'goa-demo') && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={resettingDemo}
                    onClick={() => void handleResetDemo()}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {resettingDemo ? 'Resetting…' : 'Reset Demo Data'}
                  </Button>
                )}
              </div>
              {isAdmin && (
                <Button type="submit" size="sm" disabled={savingSettings}>
                  {savingSettings ? 'Saving…' : 'Save Settings'}
                </Button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Right Column: Share Invite Card + Live Activity Audit Log */}
      <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
        {/* Invite Card */}
        <div className="rounded-2xl border border-terra-200 bg-gradient-to-br from-terra-50 via-white to-linen p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-terra-700">
              Invite Code
            </span>
            <Badge tone="teal">Join anytime</Badge>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-sandstone bg-white px-4 py-3">
            <span className="font-mono text-2xl font-bold tracking-widest text-ink">
              {trip.join_code}
            </span>
            <Button
              size="xs"
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(trip.join_code);
                onToast('success', `Copied join code ${trip.join_code}`);
              }}
            >
              <Copy className="w-3 h-3" />
              Copy
            </Button>
          </div>
          <p className="text-xs text-slatewarm leading-relaxed">
            Anyone joining via this link gets their exact join date & time logged so earlier expenses won’t charge them automatically.
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              className="flex-1"
              onClick={async () => {
                await navigator.clipboard.writeText(shareLink);
                onToast('success', 'Shareable invite link copied!');
              }}
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Link
            </Button>
            <Button size="sm" className="flex-1" onClick={onOpenInvite}>
              <QrCode className="w-3.5 h-3.5" />
              Show QR Code
            </Button>
          </div>
        </div>

        {/* Live Activity Feed */}
        <div className="rounded-2xl border border-sandstone bg-white p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-tealdeep-600" />
              <h3 className="text-sm font-semibold text-ink">Live Activity Audit Log</h3>
            </div>
            <span className="text-[11px] text-stonewarm">{activity.length} events</span>
          </div>

          <div className="max-h-[420px] overflow-y-auto pr-1 space-y-2.5">
            {activity.length === 0 ? (
              <p className="text-xs text-stonewarm text-center py-6">No activity recorded yet.</p>
            ) : (
              activity.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start gap-2.5 text-xs border-l-2 border-sandstone pl-3 py-0.5"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-slatewarm leading-snug">
                      <strong className="font-semibold text-ink">{ev.actor_name}</strong>{' '}
                      {ev.summary}
                    </p>
                    <span className="text-[10px] text-stonewarm">
                      {formatDateTime(ev.created_at)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Add Member Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Member to Trip"
        subtitle="Set exact join date & time to test mid-trip / late-joiner fairness"
        maxWidth="sm"
      >
        <form onSubmit={(e) => void handleAddMember(e)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Full Name *</label>
            <input
              type="text"
              required
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Arjun Patel"
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Join Date & Time *</label>
            <input
              type="datetime-local"
              required
              value={newJoinAt}
              onChange={(e) => setNewJoinAt(e.target.value)}
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
            />
            <p className="mt-1 text-[11px] text-stonewarm">
              Expenses dated before this time will automatically exclude this person.
            </p>
          </div>

          {isAdmin && (
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as MemberRole)}
                className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink"
              >
                <option value="member">Member (add stops, modes & expenses)</option>
                <option value="admin">Trip Admin (manage members, overrides & close trip)</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">UPI ID (optional, for instant QR)</label>
            <input
              type="text"
              value={newUpi}
              onChange={(e) => setNewUpi(e.target.value)}
              placeholder="e.g., arjun@okaxis"
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Note (optional)</label>
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="e.g., Joining from Udaipur stop"
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-sandstone">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={adding}>
              {adding ? 'Adding…' : 'Add Member'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Mark Left / Inactive Modal */}
      <Modal
        open={Boolean(leavingMember)}
        onClose={() => setLeavingMember(null)}
        title={`Mark ${leavingMember?.name ?? ''} as Left`}
        subtitle="Protects them from being charged for subsequent expenses"
        maxWidth="sm"
      >
        <form onSubmit={(e) => void handleConfirmLeave(e)} className="space-y-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-900">
            Historical expenses before this date/time stay unchanged. All future expenses after this point will exclude{' '}
            <strong>{leavingMember?.name}</strong> by default (Admin can still override if needed).
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Departure Date & Time *</label>
            <input
              type="datetime-local"
              required
              value={leaveAt}
              onChange={(e) => setLeaveAt(e.target.value)}
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-sandstone">
            <Button type="button" variant="secondary" onClick={() => setLeavingMember(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={savingLeave}>
              {savingLeave ? 'Updating…' : 'Mark Left / Inactive'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Member Profile Modal */}
      <Modal
        open={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        title={`Edit ${editingMember?.name ?? ''}`}
        maxWidth="sm"
      >
        <form onSubmit={(e) => void handleSaveMemberEdit(e)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">UPI ID (for INR settlements)</label>
            <input
              type="text"
              value={editUpi}
              onChange={(e) => setEditUpi(e.target.value)}
              placeholder="name@okaxis"
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
            />
          </div>
          {isAdmin && (
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Recorded Join Date & Time</label>
              <input
                type="datetime-local"
                value={editJoinAt}
                onChange={(e) => setEditJoinAt(e.target.value)}
                className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Note</label>
            <input
              type="text"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-sandstone">
            <Button type="button" variant="secondary" onClick={() => setEditingMember(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
