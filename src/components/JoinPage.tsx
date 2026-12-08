import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, MapPin, ShieldCheck, UserPlus } from 'lucide-react';
import type { TripBundle } from '../types';
import {
  findTripByCode,
  joinOrAddMember,
  loadTripBundle,
  rememberTripId,
  saveMemberId,
} from '../lib/api';
import { formatShortDate } from '../lib/math';
import { Avatar, Badge, BrandMark, Button } from './ui';

interface JoinPageProps {
  code: string;
  onGoHome: () => void;
  onJoined: (tripId: string) => void;
  onToast: (tone: 'success' | 'error' | 'info', msg: string) => void;
}

function nowDatetimeLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const JoinPage: React.FC<JoinPageProps> = ({ code, onGoHome, onJoined, onToast }) => {
  const [bundle, setBundle] = useState<TripBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [name, setName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [joinedAt, setJoinedAt] = useState(nowDatetimeLocal());
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    void (async () => {
      try {
        const trip = await findTripByCode(code);
        if (!active) return;
        if (!trip) {
          setNotFound(true);
          return;
        }
        const full = await loadTripBundle(trip.id);
        if (!active) return;
        if (!full) {
          setNotFound(true);
          return;
        }
        setBundle(full);
      } catch (err) {
        if (active) {
          onToast('error', err instanceof Error ? err.message : 'Failed to load invite.');
          setNotFound(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [code, onToast]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle || !name.trim()) return;
    setSubmitting(true);
    try {
      const joinIso = joinedAt ? new Date(joinedAt).toISOString() : new Date().toISOString();
      const member = await joinOrAddMember({
        tripId: bundle.trip.id,
        name,
        role: 'member',
        joinedAt: joinIso,
        upiId,
        existingCount: bundle.members.length,
        viaInvite: true,
      });
      saveMemberId(bundle.trip.id, member.id);
      rememberTripId(bundle.trip.id);
      onToast(
        'success',
        `Welcome to ${bundle.trip.name}, ${member.name}! Earlier expenses won’t charge you automatically.`
      );
      onJoined(bundle.trip.id);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not join trip.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimExisting = (memberId: string, memberName: string) => {
    if (!bundle) return;
    saveMemberId(bundle.trip.id, memberId);
    rememberTripId(bundle.trip.id);
    onToast('info', `Signed in as ${memberName}.`);
    onJoined(bundle.trip.id);
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen topo-bg flex flex-col items-center justify-center p-4 focus:outline-none"
    >
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slatewarm hover:text-ink"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Trips
          </button>
          <div className="flex items-center gap-1.5">
            <BrandMark size={24} />
            <span className="font-display font-bold text-ink">TripSplit</span>
          </div>
        </div>

        <div className="rounded-3xl border border-sandstone bg-white p-6 shadow-elevated space-y-5">
          {loading ? (
            <div className="py-12 text-center space-y-3 animate-pulse">
              <div className="h-5 w-28 bg-linen rounded mx-auto" />
              <div className="h-7 w-2/3 bg-linen rounded mx-auto" />
              <div className="h-4 w-1/2 bg-linen rounded mx-auto" />
            </div>
          ) : notFound || !bundle ? (
            <div className="py-8 text-center space-y-3">
              <Badge tone="rose">Invalid Code</Badge>
              <h1 className="font-display text-xl font-semibold text-ink">
                Trip invite “{code}” not found
              </h1>
              <p className="text-xs text-stonewarm">
                Double-check the join code from your friend, or explore our live demo trips on the home page.
              </p>
              <Button onClick={onGoHome}>Back to Home</Button>
            </div>
          ) : (
            <>
              <div className="space-y-2 text-center">
                <div className="flex items-center justify-center gap-1.5">
                  <Badge tone="terra">Invite · {bundle.trip.join_code}</Badge>
                  <Badge tone={bundle.trip.status === 'closed' ? 'neutral' : 'teal'}>
                    {bundle.trip.status === 'closed' ? 'Closed' : 'Active'}
                  </Badge>
                </div>
                <h1 className="font-display text-2xl font-semibold text-ink tracking-tight">
                  {bundle.trip.name}
                </h1>
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-stonewarm">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatShortDate(bundle.trip.start_date)} – {formatShortDate(bundle.trip.end_date)}
                  </span>
                  <span>·</span>
                  <span>{bundle.trip.currency}</span>
                </div>
                {bundle.stops.length > 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-sandstone bg-alabaster px-3 py-1 text-xs text-slatewarm max-w-full">
                    <MapPin className="w-3 h-3 text-terra-600 shrink-0" />
                    <span className="truncate">
                      {[...bundle.stops]
                        .sort((a, b) => a.pos - b.pos)
                        .map((s) => s.name)
                        .join(' → ')}
                    </span>
                  </div>
                )}
              </div>

              {bundle.trip.status === 'active' ? (
                <form onSubmit={(e) => void handleJoin(e)} className="space-y-3.5">
                  <div className="rounded-xl border border-emerald-200 bg-tealdeep-50/70 p-3 text-[11px] text-tealdeep-700 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Your exact join date & time is recorded so you are <strong>not automatically charged</strong> for earlier trip expenses.
                    </span>
                  </div>

                  <div>
                    <label htmlFor="joinpage-your-name-26" className="block text-xs font-semibold text-ink mb-1">Your Name *</label>
                    <input id="joinpage-your-name-26"
                      type="text"
                      required
                            value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Neha Kapoor"
                      className="w-full rounded-xl border border-sandstone bg-alabaster px-3.5 py-2.5 text-sm text-ink focus:border-terra-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="joinpage-join-date-time-25" className="block text-xs font-semibold text-ink mb-1">
                      Join Date & Time
                    </label>
                    <input id="joinpage-join-date-time-25"
                      type="datetime-local"
                      value={joinedAt}
                      onChange={(e) => setJoinedAt(e.target.value)}
                      className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
                    />
                  </div>

                  {bundle.trip.currency === 'INR' && (
                    <div>
                      <label htmlFor="joinpage-your-upi-id-optional-24" className="block text-xs font-semibold text-ink mb-1">
                        Your UPI ID <span className="font-normal text-stonewarm">(optional)</span>
                      </label>
                      <input id="joinpage-your-upi-id-optional-24"
                        type="text"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="yourname@okaxis"
                        className="w-full rounded-xl border border-sandstone bg-alabaster px-3 py-2 text-xs font-mono text-ink"
                      />
                    </div>
                  )}

                  <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                    <UserPlus className="w-4 h-4" />
                    {submitting ? 'Joining Trip…' : 'Join Ongoing Trip'}
                  </Button>
                </form>
              ) : (
                <div className="rounded-xl bg-linen p-3 text-xs text-slatewarm text-center">
                  This trip is closed — select a member below to view the final settlement report.
                </div>
              )}

              {/* Or continue as existing member */}
              {bundle.members.length > 0 && (
                <div className="pt-4 border-t border-sandstone space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-stonewarm text-center">
                    Already on this trip? Continue as:
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {bundle.members.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleClaimExisting(m.id, m.name)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-sandstone bg-alabaster hover:bg-terra-50 hover:border-terra-300 pl-1 pr-3 py-1 text-xs font-medium text-ink transition-colors"
                      >
                        <Avatar name={m.name} color={m.avatar_color} size="xs" />
                        <span>{m.name.split(' ')[0]}</span>
                        <ArrowRight className="w-3 h-3 text-stonewarm" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
};
