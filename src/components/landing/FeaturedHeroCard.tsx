import React from 'react';
import { ArrowRight, Bus, Car, GitBranch, Radio, TrainFront } from 'lucide-react';
import { formatMoney } from '../../lib/math';
import type { TripSummaryCard } from '../../types';
import { Badge } from '../ui';

interface FeaturedHeroCardProps {
  rajasthanDemo: TripSummaryCard | undefined;
  onOpenTrip: (tripId: string) => void;
}

/** Editorial live preview artifact card displayed in the right hero column of LandingPage. */
export const FeaturedHeroCard: React.FC<FeaturedHeroCardProps> = ({
  rajasthanDemo,
  onOpenTrip,
}) => (
  <div className="lg:col-span-6">
    <div className="relative rounded-3xl border border-sandstone bg-white p-5 sm:p-6 shadow-elevated space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-terra-600">
              Featured Live Trip
            </span>
            <Badge tone="teal">
              <Radio className="w-2.5 h-2.5" aria-hidden="true" />
              Synced
            </Badge>
          </div>
          <h3 className="font-display text-xl font-semibold text-ink mt-1">
            Rajasthan Heritage Circuit
          </h3>
          <p className="text-xs text-stonewarm">7 Dec – 12 Dec · 709 km · Code RAJ2026</p>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-stonewarm">
            Total Spend
          </div>
          <div className="font-mono text-xl font-bold tabular-nums text-ink">
            {rajasthanDemo
              ? formatMoney(rajasthanDemo.totalCents, rajasthanDemo.trip.currency)
              : '₹32,020'}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-sandstone bg-alabaster p-4 space-y-3">
        <div className="flex items-center justify-between text-[11px] font-semibold text-stonewarm">
          <span>Multi-Stop Route (5 stops)</span>
          <span className="text-terra-600">Ajmer added Day 3</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-tealdeep-600 text-white px-2.5 py-1 font-semibold">
            <span className="text-[10px] opacity-80">1</span> Delhi
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-full px-2 py-0.5">
            <TrainFront className="w-2.5 h-2.5" aria-hidden="true" /> Train
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-sandstone text-ink px-2.5 py-1 font-semibold">
            <span className="text-[10px] text-terra-600">2</span> Jaipur
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-terra-700 bg-terra-50 border border-terra-200 rounded-full px-2 py-0.5">
            <Car className="w-2.5 h-2.5" aria-hidden="true" /> Cab
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 px-2.5 py-1 font-semibold">
            <span className="text-[10px]">3</span> Ajmer
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-terra-700 bg-terra-50 border border-terra-200 rounded-full px-2 py-0.5">
            <Car className="w-2.5 h-2.5" aria-hidden="true" /> Cab
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-sandstone text-ink px-2.5 py-1 font-semibold">
            <span className="text-[10px] text-terra-600">4</span> Pushkar
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-tealdeep-700 bg-tealdeep-50 border border-emerald-200 rounded-full px-2 py-0.5">
            <Bus className="w-2.5 h-2.5" aria-hidden="true" /> Bus
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink text-white px-2.5 py-1 font-semibold">
            <span className="text-[10px] opacity-75">5</span> Udaipur
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-xl border border-sandstone bg-white px-3.5 py-2.5 text-xs">
          <div>
            <div className="font-semibold text-ink">Jaipur Hotel (Fixed · Day 1)</div>
            <div className="text-[11px] text-stonewarm">
              Split 3 ways · Neha excluded (joined Day 4)
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="font-bold text-ink">₹9,000</div>
            <div className="text-[10px] text-tealdeep-600">₹3,000 each</div>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-sandstone bg-white px-3.5 py-2.5 text-xs">
          <div>
            <div className="font-semibold text-ink">Amer Fort Entry (Uneven ÷ 3)</div>
            <div className="text-[11px] text-stonewarm">
              Exact paise: ₹333.34 + ₹333.33 + ₹333.33
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="font-bold text-ink">₹1,000</div>
            <div className="text-[10px] text-tealdeep-600">Σ exact ✓</div>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-tealdeep-50/60 px-3.5 py-2.5 text-xs">
          <div>
            <div className="font-semibold text-tealdeep-700">Scooter Rental (Day 4)</div>
            <div className="text-[11px] text-tealdeep-700/80">Neha joined! Auto-split 4 ways</div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="font-bold text-tealdeep-700">₹1,200</div>
            <div className="text-[10px] text-tealdeep-700">₹300 each</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1 border-t border-sandstone text-xs">
        <div className="flex items-center gap-1.5 text-slatewarm">
          <GitBranch className="w-3.5 h-3.5 text-terra-600" aria-hidden="true" />
          <span>
            <strong className="text-ink font-mono">28</strong> split debts →{' '}
            <strong className="text-tealdeep-700 font-mono">3</strong> UPI payments
          </span>
        </div>
        {rajasthanDemo && (
          <button
            type="button"
            onClick={() => onOpenTrip(rajasthanDemo.trip.id)}
            className="font-semibold text-terra-600 hover:text-terra-700 inline-flex items-center gap-1"
          >
            Explore live <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  </div>
);
