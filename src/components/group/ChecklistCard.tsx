import React, { useState } from 'react';
import { CheckSquare, Plus, Square, Trash2 } from 'lucide-react';
import { addChecklistItem, deleteChecklistItem, toggleChecklistItem } from '../../lib/api';
import { CHECKLIST_CATEGORIES } from '../../lib/constants';
import type { ChecklistCategory, ChecklistItem, Member } from '../../types';
import { Avatar, Badge, Button, cn } from '../ui';

interface ChecklistCardProps {
  tripId: string;
  checklist: ChecklistItem[];
  members: Member[];
  memberMap: Map<string, Member>;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

/** Real-time collaborative packing and booking prep checklist panel inside GroupTab. */
export const ChecklistCard: React.FC<ChecklistCardProps> = ({
  tripId,
  checklist,
  members,
  memberMap,
  onRefresh,
  onToast,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ChecklistCategory>('packing');
  const [assigneeId, setAssigneeId] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await addChecklistItem({
        tripId,
        title: title.trim(),
        category,
        assignedMemberId: assigneeId || null,
      });
      setTitle('');
      onToast('success', 'Checklist item added.');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not add checklist item.');
    }
  };

  return (
    <div className="rounded-2xl border border-sandstone bg-white p-5 shadow-card space-y-4">
      <div>
        <h3 className="font-display text-lg font-semibold text-ink">
          Shared Packing &amp; Prep Checklist
        </h3>
        <p className="text-xs text-stonewarm">
          Real-time synced checklist for bookings, IDs, tickets &amp; gear.
        </p>
      </div>

      <form onSubmit={(e) => void handleAdd(e)} className="flex flex-wrap gap-2">
        <input
          type="text"
          maxLength={140}
          aria-label="New checklist item"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add item (e.g., Carry driving license, book boat)..."
          className="flex-1 min-w-[180px] rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
        />
        <select
          aria-label="Checklist category"
          value={category}
          onChange={(e) => setCategory(e.target.value as ChecklistCategory)}
          className="rounded-xl border border-sandstone bg-alabaster px-2.5 py-2 text-xs text-ink"
        >
          {CHECKLIST_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Assign checklist item"
          value={assigneeId}
          onChange={(e) => setAssigneeId(e.target.value)}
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
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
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
                    <CheckSquare className="w-4 h-4 text-tealdeep-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <Square className="w-4 h-4 text-sanddark shrink-0" aria-hidden="true" />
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
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
