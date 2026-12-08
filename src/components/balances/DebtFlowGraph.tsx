import React, { useMemo } from 'react';
import { formatMoney } from '../../lib/math';
import type { Member, Transfer } from '../../types';

export const DebtFlowGraph: React.FC<{
  members: Member[];
  transfers: Transfer[];
  currency: string;
  accent: string;
  emptyLabel: string;
}> = React.memo(({ members, transfers, currency, accent, emptyLabel }) => {
  const memberList = members.slice(0, 10);
  const w = 380;
  const h = 258;
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.34;

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number; member: Member }>();
    const n = Math.max(1, memberList.length);
    memberList.forEach((m, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      map.set(m.id, {
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        member: m,
      });
    });
    return map;
  }, [memberList, cx, cy, r]);

  const markerId = `arrow-${accent.replace('#', '')}`;

  return (
    <div className="relative rounded-xl border border-sandstone bg-alabaster/70 overflow-hidden">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-[215px]"
        role="img"
        aria-label={
          transfers.length === 0
            ? emptyLabel
            : `Debt flow diagram with ${transfers.length} transfer arrow${transfers.length === 1 ? '' : 's'} among ${memberList.length} members`
        }
      >
        <title>
          {transfers.length === 0
            ? emptyLabel
            : `${transfers.length} transfer${transfers.length === 1 ? '' : 's'} across ${memberList.length} travelers`}
        </title>
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill={accent} />
          </marker>
        </defs>

        {transfers.length === 0 ? (
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fontSize="11"
            fill="#78716C"
            fontWeight="500"
          >
            {emptyLabel}
          </text>
        ) : (
          transfers.map((t, idx) => {
            const from = positions.get(t.fromId);
            const to = positions.get(t.toId);
            if (!from || !to) return null;
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const dist = Math.hypot(dx, dy) || 1;
            const padStart = 21;
            const padEnd = 24;
            const sx = from.x + (dx / dist) * padStart;
            const sy = from.y + (dy / dist) * padStart;
            const ex = to.x - (dx / dist) * padEnd;
            const ey = to.y - (dy / dist) * padEnd;
            // Subtle curve offset so parallel/crossing edges remain clear
            const curve = (idx % 2 === 0 ? 1 : -1) * 14;
            const mx = (sx + ex) / 2 - (dy / dist) * curve;
            const my = (sy + ey) / 2 + (dx / dist) * curve;
            const lx = 0.25 * sx + 0.5 * mx + 0.25 * ex;
            const ly = 0.25 * sy + 0.5 * my + 0.25 * ey;

            return (
              <g key={`${t.fromId}-${t.toId}-${idx}`}>
                <path
                  d={`M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`}
                  fill="none"
                  stroke={accent}
                  strokeWidth="2"
                  strokeOpacity="0.82"
                  markerEnd={`url(#${markerId})`}
                />
                <rect
                  x={lx - 26}
                  y={ly - 8}
                  width="52"
                  height="15"
                  rx="7"
                  fill="#FFFFFF"
                  stroke={accent}
                  strokeWidth="0.9"
                  strokeOpacity="0.45"
                />
                <text
                  x={lx}
                  y={ly + 2.5}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="700"
                  fill="#181715"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatMoney(t.amountCents, currency, { compact: true })}
                </text>
              </g>
            );
          })
        )}

        {memberList.map((m) => {
          const pt = positions.get(m.id);
          if (!pt) return null;
          const initials = m.name
            .split(/\s+/)
            .slice(0, 2)
            .map((p) => p[0])
            .join('')
            .toUpperCase();
          return (
            <g key={m.id}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="17"
                fill={m.avatar_color}
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              <text
                x={pt.x}
                y={pt.y + 3.5}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                fill="#FFFFFF"
              >
                {initials}
              </text>
              <text
                x={pt.x}
                y={pt.y < cy - 20 ? pt.y - 23 : pt.y + 30}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="600"
                fill="#181715"
              >
                {m.name.split(' ')[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
});
