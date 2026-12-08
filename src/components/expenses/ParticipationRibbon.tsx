import React from 'react';
import { formatShortDate, getTripDayNumber, isoToLocalDate } from '../../lib/math';
import type { Member, Trip } from '../../types';
import { Avatar, Badge } from '../ui';

interface ParticipationRibbonProps {
  trip: Trip;
  members: Member[];
  days: number;
}

/** Gantt-style active window ribbon highlighting late joiners and early leavers at a glance. */
export const ParticipationRibbon: React.FC<ParticipationRibbonProps> = ({
  trip,
  members,
  days,
}) => (
  <div className="rounded-2xl border border-sandstone bg-white p-4 shadow-card">
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-stonewarm">
          Member Participation Window (Auto-Split Eligibility)
        </h3>
      </div>
      <span className="text-[11px] text-stonewarm">
        {formatShortDate(trip.start_date)} – {formatShortDate(trip.end_date)} ({days} days)
      </span>
    </div>
    <div className="space-y-2">
      {members.map((m) => {
        const joinDay = Math.max(
          1,
          Math.min(days, getTripDayNumber(isoToLocalDate(m.joined_at), trip.start_date) ?? 1)
        );
        const leftDay = m.left_at
          ? Math.max(
              joinDay,
              Math.min(days, getTripDayNumber(isoToLocalDate(m.left_at), trip.start_date) ?? days)
            )
          : days;
        const leftPct = ((joinDay - 1) / days) * 100;
        const widthPct = ((leftDay - joinDay + 1) / days) * 100;
        const isLate = joinDay > 1;
        const isEarly = Boolean(m.left_at) && leftDay < days;

        return (
          <div key={m.id} className="grid grid-cols-12 items-center gap-2 text-xs">
            <div className="col-span-4 sm:col-span-3 flex items-center gap-2 min-w-0">
              <Avatar name={m.name} color={m.avatar_color} size="xs" />
              <span className="font-medium text-ink truncate">{m.name.split(' ')[0]}</span>
            </div>
            <div className="col-span-5 sm:col-span-7 relative h-5 rounded-full bg-linen overflow-hidden border border-sandstone/70">
              <div
                style={{
                  left: `${leftPct}%`,
                  width: `${Math.max(8, widthPct)}%`,
                  backgroundColor: m.avatar_color,
                }}
                className="absolute top-0.5 bottom-0.5 rounded-full opacity-85 flex items-center justify-center text-[9px] font-bold text-white px-2 truncate"
              >
                D{joinDay}–D{leftDay}
              </div>
            </div>
            <div className="col-span-3 sm:col-span-2 text-right">
              {isLate ? (
                <Badge tone="amber" className="text-[10px]">
                  Joined D{joinDay}
                </Badge>
              ) : isEarly ? (
                <Badge tone="rose" className="text-[10px]">
                  Left D{leftDay}
                </Badge>
              ) : (
                <span className="text-[10px] text-stonewarm">Full trip</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  </div>
);
