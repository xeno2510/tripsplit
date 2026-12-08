import React, { useMemo, useState } from 'react';
import {
  Crown,
  QrCode,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import type {
  ActivityLog,
  ChecklistItem,
  Member,
  MemberRole,
  Trip,
} from '../types';
import {
  formatDateTime,
  getTripDayNumber,
  isoToLocalDate,
  minorToInputString,
  parseMoneyToMinor,
} from '../lib/math';
import {
  joinOrAddMember,
  removeMember,
  resetDemoTrip,
  updateMember,
  updateTripSettings,
} from '../lib/api';
import { Avatar, Badge, Button, ConfirmDialog, cn } from './ui';
import { useConfirm } from '../hooks/useConfirm';
import { GroupActivityCard } from './group/GroupActivityCard';
import { ChecklistCard } from './group/ChecklistCard';
import { MemberModals } from './group/MemberModals';
import { TripSettingsCard } from './group/TripSettingsCard';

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

  const { confirm, confirmDialogProps } = useConfirm();

  const handleRemoveMember = async (m: Member) => {
    const adminCount = members.filter((x) => x.role === 'admin').length;
    if (m.role === 'admin' && adminCount <= 1) {
      onToast('error', 'Cannot remove the last Trip Admin.');
      return;
    }
    const ok = await confirm({
      title: `Remove ${m.name}`,
      message: `Remove ${m.name} from this trip? Members with expense history should be marked as Left instead.`,
      confirmLabel: 'Remove member',
      tone: 'danger',
    });
    if (!ok) return;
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
    const ok = await confirm({
      title: 'Reset demo trip',
      message: 'Reset this demo trip back to its original seeded route, members, and expenses? Current edits will be replaced.',
      confirmLabel: 'Reset demo',
      tone: 'danger',
    });
    if (!ok) return;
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

        <ChecklistCard
          tripId={trip.id}
          checklist={checklist}
          members={members}
          memberMap={memberMap}
          onRefresh={onRefresh}
          onToast={onToast}
        />

        <TripSettingsCard
          trip={trip}
          isAdmin={isAdmin}
          isClosed={isClosed}
          setName={setName}
          setStart={setStart}
          setEnd={setEnd}
          setCurrency={setCurrency}
          setBudget={setBudget}
          setDesc={setDesc}
          savingSettings={savingSettings}
          resettingDemo={resettingDemo}
          onNameChange={setSetName}
          onStartChange={setSetStart}
          onEndChange={setSetEnd}
          onCurrencyChange={setSetCurrency}
          onBudgetChange={setSetBudget}
          onDescChange={setSetDesc}
          onSaveSettings={handleSaveSettings}
          onReopen={handleReopen}
          onOpenCloseModal={onOpenCloseModal}
          onResetDemo={handleResetDemo}
        />
      </div>

      <GroupActivityCard
        trip={trip}
        shareLink={shareLink}
        activity={activity}
        onOpenInvite={onOpenInvite}
        onToast={onToast}
      />

      <MemberModals
        isAdmin={isAdmin}
        addOpen={addOpen}
        adding={adding}
        newName={newName}
        newJoinAt={newJoinAt}
        newRole={newRole}
        newUpi={newUpi}
        newNote={newNote}
        onCloseAdd={() => setAddOpen(false)}
        onNewNameChange={setNewName}
        onNewJoinAtChange={setNewJoinAt}
        onNewRoleChange={setNewRole}
        onNewUpiChange={setNewUpi}
        onNewNoteChange={setNewNote}
        onSubmitAdd={handleAddMember}
        leavingMember={leavingMember}
        leaveAt={leaveAt}
        savingLeave={savingLeave}
        onCloseLeave={() => setLeavingMember(null)}
        onLeaveAtChange={setLeaveAt}
        onSubmitLeave={handleConfirmLeave}
        editingMember={editingMember}
        editUpi={editUpi}
        editJoinAt={editJoinAt}
        editNote={editNote}
        onCloseEdit={() => setEditingMember(null)}
        onEditUpiChange={setEditUpi}
        onEditJoinAtChange={setEditJoinAt}
        onEditNoteChange={setEditNote}
        onSubmitEdit={handleSaveMemberEdit}
      />
      <ConfirmDialog {...confirmDialogProps} />
    </div>
  );
};
