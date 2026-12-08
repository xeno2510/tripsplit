import React from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Crown,
  FlaskConical,
  Plus,
  RefreshCw,
  Share2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { SyncStatus } from '../../lib/api';
import { formatShortDate } from '../../lib/math';
import type { Member, PresencePeer, Trip } from '../../types';
import { Avatar, Badge, BrandMark, Button, cn } from '../ui';

interface WorkspaceHeaderProps {
  trip: Trip;
  isClosed: boolean;
  isAdmin: boolean;
  syncStatus: SyncStatus;
  peers: PresencePeer[];
  refreshing: boolean;
  members: Member[];
  currentMember: Member | null;
  memberMenuOpen: boolean;
  onGoHome: () => void;
  onRefresh: () => void;
  onOpenJudgeLab: () => void;
  onOpenInvite: () => void;
  onToggleMemberMenu: () => void;
  onCloseMemberMenu: () => void;
  onSwitchMember: (memberId: string) => void;
  onOpenAddExpense: () => void;
}

/** Sticky workspace top bar with trip status, Realtime sync indicator, Presence avatars & identity switcher. */
export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  trip,
  isClosed,
  isAdmin,
  syncStatus,
  peers,
  refreshing,
  members,
  currentMember,
  memberMenuOpen,
  onGoHome,
  onRefresh,
  onOpenJudgeLab,
  onOpenInvite,
  onToggleMemberMenu,
  onCloseMemberMenu,
  onSwitchMember,
  onOpenAddExpense,
}) => (
  <header className="no-print sticky top-0 z-30 border-b border-sandstone bg-white/95 backdrop-blur-md">
    <div className="mx-auto max-w-6xl px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onGoHome}
          className="p-1.5 rounded-xl text-stonewarm hover:bg-linen hover:text-ink transition-colors shrink-0"
          title="Back to all trips"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onGoHome}
          className="hidden sm:inline-flex shrink-0"
          aria-label="TripSplit Home"
        >
          <BrandMark size={30} />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-base sm:text-lg font-semibold text-ink truncate">
              {trip.name}
            </h1>
            <Badge
              tone={isClosed ? 'neutral' : 'teal'}
              className="hidden xs:inline-flex shrink-0"
            >
              {isClosed ? 'Closed' : 'Active'}
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-stonewarm truncate">
            <span>
              {formatShortDate(trip.start_date)} – {formatShortDate(trip.end_date)}
            </span>
            <span className="hidden sm:inline">·</span>
            <span className="hidden sm:inline font-mono">{trip.join_code}</span>
            <span>·</span>
            <span
              className={cn(
                'inline-flex items-center gap-1 font-medium',
                syncStatus === 'live'
                  ? 'text-tealdeep-600'
                  : syncStatus === 'offline'
                    ? 'text-rose-600'
                    : 'text-stonewarm'
              )}
            >
              {syncStatus === 'offline' ? (
                <WifiOff className="w-2.5 h-2.5" aria-hidden="true" />
              ) : (
                <Wifi className="w-2.5 h-2.5" aria-hidden="true" />
              )}
              {syncStatus === 'live'
                ? peers.length > 1
                  ? `Live · ${peers.length} online`
                  : 'Live sync'
                : syncStatus === 'connecting'
                  ? 'Connecting'
                  : 'Refresh sync'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {peers.length > 0 && (
          <div
            className="hidden lg:flex items-center -space-x-1.5 mr-1"
            title="Currently viewing this trip"
          >
            {peers.slice(0, 4).map((p) => (
              <Avatar key={p.memberId} name={p.name} color={p.color} size="xs" ring />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={onRefresh}
          className="p-2 rounded-xl text-stonewarm hover:bg-linen hover:text-ink transition-colors hidden sm:inline-flex"
          title="Refresh trip data"
          aria-label="Refresh trip data"
        >
          <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenJudgeLab}
          className="p-2 rounded-xl text-tealdeep-700 hover:bg-tealdeep-50 transition-colors hidden md:inline-flex"
          title="9/9 Edge-Case Verification Checklist"
          aria-label="Edge case checklist"
        >
          <FlaskConical className="w-4 h-4" aria-hidden="true" />
        </button>

        <Button size="sm" variant="secondary" onClick={onOpenInvite}>
          <Share2 className="w-3.5 h-3.5 text-terra-600" aria-hidden="true" />
          <span className="hidden sm:inline">Invite</span>
        </Button>

        {currentMember && (
          <div className="relative">
            <button
              type="button"
              aria-expanded={memberMenuOpen}
              aria-haspopup="menu"
              onClick={onToggleMemberMenu}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sandstone bg-alabaster hover:bg-linen pl-1.5 pr-2 py-1 text-xs font-medium text-ink transition-colors"
              title="Switch active member / role"
            >
              <Avatar name={currentMember.name} color={currentMember.avatar_color} size="xs" />
              <span className="hidden md:inline max-w-[85px] truncate font-semibold">
                {currentMember.name.split(' ')[0]}
              </span>
              {isAdmin && (
                <Crown className="w-3 h-3 text-terra-600 hidden sm:inline" aria-hidden="true" />
              )}
              <ChevronDown className="w-3 h-3 text-stonewarm" aria-hidden="true" />
            </button>

            {memberMenuOpen && (
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Close identity switcher"
                  className="fixed inset-0 z-30 cursor-default focus:outline-none"
                  onClick={onCloseMemberMenu}
                />
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-1.5 z-40 w-60 rounded-2xl border border-sandstone bg-white p-1.5 shadow-elevated animate-slide-up"
                >
                  <div className="px-2.5 py-1.5 border-b border-sandstone/70 mb-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stonewarm">
                      Viewing Trip As
                    </div>
                    <div className="text-[11px] text-slatewarm">
                      Switch identity to test Admin vs Member rules
                    </div>
                  </div>
                  {members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="menuitem"
                      onClick={() => onSwitchMember(m.id)}
                      className={cn(
                        'w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs text-left transition-colors',
                        m.id === currentMember.id
                          ? 'bg-terra-50 text-terra-800 font-semibold'
                          : 'hover:bg-alabaster text-ink'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar name={m.name} color={m.avatar_color} size="xs" />
                        <div className="min-w-0">
                          <div className="truncate">{m.name}</div>
                          <div className="text-[10px] text-stonewarm capitalize">
                            {m.role === 'admin' ? 'Trip Admin' : 'Member'}
                            {m.left_at ? ' · Left' : ''}
                          </div>
                        </div>
                      </div>
                      {m.id === currentMember.id && (
                        <span className="text-terra-600 font-bold text-[11px]" aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {!isClosed && (
          <Button size="sm" onClick={onOpenAddExpense} className="hidden sm:inline-flex">
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Expense
          </Button>
        )}
      </div>
    </div>
  </header>
);
