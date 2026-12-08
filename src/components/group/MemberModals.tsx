import React from 'react';
import type { Member, MemberRole } from '../../types';
import { Button, Modal } from '../ui';

interface MemberModalsProps {
  isAdmin: boolean;
  addOpen: boolean;
  adding: boolean;
  newName: string;
  newJoinAt: string;
  newRole: MemberRole;
  newUpi: string;
  newNote: string;
  onCloseAdd: () => void;
  onNewNameChange: (v: string) => void;
  onNewJoinAtChange: (v: string) => void;
  onNewRoleChange: (v: MemberRole) => void;
  onNewUpiChange: (v: string) => void;
  onNewNoteChange: (v: string) => void;
  onSubmitAdd: (e: React.FormEvent) => Promise<void>;
  leavingMember: Member | null;
  leaveAt: string;
  savingLeave: boolean;
  onCloseLeave: () => void;
  onLeaveAtChange: (v: string) => void;
  onSubmitLeave: (e: React.FormEvent) => Promise<void>;
  editingMember: Member | null;
  editUpi: string;
  editJoinAt: string;
  editNote: string;
  onCloseEdit: () => void;
  onEditUpiChange: (v: string) => void;
  onEditJoinAtChange: (v: string) => void;
  onEditNoteChange: (v: string) => void;
  onSubmitEdit: (e: React.FormEvent) => Promise<void>;
}

/** Focused member lifecycle dialogs: Add Member, Mark Left/Inactive, and Edit Member Profile. */
export const MemberModals: React.FC<MemberModalsProps> = ({
  isAdmin,
  addOpen,
  adding,
  newName,
  newJoinAt,
  newRole,
  newUpi,
  newNote,
  onCloseAdd,
  onNewNameChange,
  onNewJoinAtChange,
  onNewRoleChange,
  onNewUpiChange,
  onNewNoteChange,
  onSubmitAdd,
  leavingMember,
  leaveAt,
  savingLeave,
  onCloseLeave,
  onLeaveAtChange,
  onSubmitLeave,
  editingMember,
  editUpi,
  editJoinAt,
  editNote,
  onCloseEdit,
  onEditUpiChange,
  onEditJoinAtChange,
  onEditNoteChange,
  onSubmitEdit,
}) => (
  <>
    <Modal
      open={addOpen}
      onClose={onCloseAdd}
      title="Add Member to Trip"
      subtitle="Set exact join date & time to test mid-trip / late-joiner fairness"
      maxWidth="sm"
    >
      <form onSubmit={(e) => void onSubmitAdd(e)} className="space-y-3.5">
        <div>
          <label htmlFor="member-add-name" className="block text-xs font-semibold text-ink mb-1">
            Full Name *
          </label>
          <input
            id="member-add-name"
            type="text"
            required
            maxLength={80}
            value={newName}
            onChange={(e) => onNewNameChange(e.target.value)}
            placeholder="e.g., Arjun Patel"
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-sm text-ink"
          />
        </div>

        <div>
          <label htmlFor="member-add-join" className="block text-xs font-semibold text-ink mb-1">
            Join Date &amp; Time *
          </label>
          <input
            id="member-add-join"
            type="datetime-local"
            required
            value={newJoinAt}
            onChange={(e) => onNewJoinAtChange(e.target.value)}
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
          />
          <p className="mt-1 text-[11px] text-stonewarm">
            Expenses dated before this time will automatically exclude this person.
          </p>
        </div>

        {isAdmin && (
          <div>
            <label htmlFor="member-add-role" className="block text-xs font-semibold text-ink mb-1">
              Role
            </label>
            <select
              id="member-add-role"
              value={newRole}
              onChange={(e) => onNewRoleChange(e.target.value as MemberRole)}
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink"
            >
              <option value="member">Member (add stops, modes &amp; expenses)</option>
              <option value="admin">Trip Admin (manage members, overrides &amp; close trip)</option>
            </select>
          </div>
        )}

        <div>
          <label htmlFor="member-add-upi" className="block text-xs font-semibold text-ink mb-1">
            UPI ID (optional, for instant QR)
          </label>
          <input
            id="member-add-upi"
            type="text"
            maxLength={100}
            value={newUpi}
            onChange={(e) => onNewUpiChange(e.target.value)}
            placeholder="e.g., arjun@okaxis"
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
          />
        </div>

        <div>
          <label htmlFor="member-add-note" className="block text-xs font-semibold text-ink mb-1">
            Note (optional)
          </label>
          <input
            id="member-add-note"
            type="text"
            maxLength={160}
            value={newNote}
            onChange={(e) => onNewNoteChange(e.target.value)}
            placeholder="e.g., Joining from Udaipur stop"
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-sandstone">
          <Button type="button" variant="secondary" onClick={onCloseAdd}>
            Cancel
          </Button>
          <Button type="submit" disabled={adding}>
            {adding ? 'Adding…' : 'Add Member'}
          </Button>
        </div>
      </form>
    </Modal>

    <Modal
      open={Boolean(leavingMember)}
      onClose={onCloseLeave}
      title={`Mark ${leavingMember?.name ?? ''} as Left`}
      subtitle="Protects them from being charged for subsequent expenses"
      maxWidth="sm"
    >
      <form onSubmit={(e) => void onSubmitLeave(e)} className="space-y-4">
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-900">
          Historical expenses before this date/time stay unchanged. All future expenses after this
          point will exclude <strong>{leavingMember?.name}</strong> by default (Admin can still
          override if needed).
        </div>
        <div>
          <label htmlFor="member-leave-at" className="block text-xs font-semibold text-ink mb-1">
            Departure Date &amp; Time *
          </label>
          <input
            id="member-leave-at"
            type="datetime-local"
            required
            value={leaveAt}
            onChange={(e) => onLeaveAtChange(e.target.value)}
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-sandstone">
          <Button type="button" variant="secondary" onClick={onCloseLeave}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={savingLeave}>
            {savingLeave ? 'Updating…' : 'Mark Left / Inactive'}
          </Button>
        </div>
      </form>
    </Modal>

    <Modal
      open={Boolean(editingMember)}
      onClose={onCloseEdit}
      title={`Edit ${editingMember?.name ?? ''}`}
      maxWidth="sm"
    >
      <form onSubmit={(e) => void onSubmitEdit(e)} className="space-y-3.5">
        <div>
          <label htmlFor="member-edit-upi" className="block text-xs font-semibold text-ink mb-1">
            UPI ID (for INR settlements)
          </label>
          <input
            id="member-edit-upi"
            type="text"
            maxLength={100}
            value={editUpi}
            onChange={(e) => onEditUpiChange(e.target.value)}
            placeholder="name@okaxis"
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
          />
        </div>
        {isAdmin && (
          <div>
            <label htmlFor="member-edit-join" className="block text-xs font-semibold text-ink mb-1">
              Recorded Join Date &amp; Time
            </label>
            <input
              id="member-edit-join"
              type="datetime-local"
              value={editJoinAt}
              onChange={(e) => onEditJoinAtChange(e.target.value)}
              className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
            />
          </div>
        )}
        <div>
          <label htmlFor="member-edit-note" className="block text-xs font-semibold text-ink mb-1">
            Note
          </label>
          <input
            id="member-edit-note"
            type="text"
            maxLength={160}
            value={editNote}
            onChange={(e) => onEditNoteChange(e.target.value)}
            className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-sandstone">
          <Button type="button" variant="secondary" onClick={onCloseEdit}>
            Cancel
          </Button>
          <Button type="submit">Save Changes</Button>
        </div>
      </form>
    </Modal>
  </>
);
