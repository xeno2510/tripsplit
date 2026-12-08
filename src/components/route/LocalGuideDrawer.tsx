import React from 'react';
import { BookOpen, MapPin, Plus, Utensils } from 'lucide-react';
import type { CityGuide } from '../../lib/cities';
import type { Stop } from '../../types';
import { Badge, Button, Drawer } from '../ui';

interface LocalGuideDrawerProps {
  stop: Stop | null;
  guide: CityGuide | null;
  isClosed: boolean;
  onClose: () => void;
  onQuickAddExpenseForStop: (stopId: string) => void;
}

/** Slide-over destination guide displaying curated must-visit spots, local food, and group tips. */
export const LocalGuideDrawer: React.FC<LocalGuideDrawerProps> = ({
  stop,
  guide,
  isClosed,
  onClose,
  onQuickAddExpenseForStop,
}) => (
  <Drawer
    open={Boolean(stop)}
    onClose={onClose}
    title={stop ? `${stop.name} · Local Guide` : ''}
    subtitle={guide?.region}
  >
    {guide && stop && (
      <div className="space-y-5">
        <div className="rounded-2xl bg-gradient-to-br from-terra-50 to-linen border border-terra-200/70 p-4">
          <p className="font-display text-base text-ink italic leading-relaxed">
            “{guide.tagline}”
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Badge tone="terra">Est. {guide.dailyBudgetINR} / day</Badge>
            <Badge tone="teal">Best: {guide.bestTime}</Badge>
          </div>
        </div>

        <div>
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stonewarm mb-2.5">
            <BookOpen className="w-3.5 h-3.5 text-terra-600" aria-hidden="true" />
            Places to Visit
          </h4>
          <ul className="space-y-2">
            {guide.mustVisit.map((place) => (
              <li
                key={place}
                className="flex items-start gap-2.5 rounded-xl border border-sandstone bg-alabaster/70 px-3 py-2 text-sm text-ink"
              >
                <MapPin className="w-4 h-4 text-terra-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{place}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stonewarm mb-2.5">
            <Utensils className="w-3.5 h-3.5 text-tealdeep-600" aria-hidden="true" />
            Local Food Highlights
          </h4>
          <ul className="space-y-2">
            {guide.localFood.map((dish) => (
              <li
                key={dish}
                className="flex items-start gap-2.5 rounded-xl border border-sandstone bg-white px-3 py-2 text-sm text-ink"
              >
                <span className="h-2 w-2 rounded-full bg-tealdeep-600 mt-1.5 shrink-0" aria-hidden="true" />
                <span>{dish}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950 leading-relaxed">
          <strong className="font-semibold block mb-0.5">Group Travel Tip</strong>
          {guide.proTip}
        </div>

        {!isClosed && (
          <Button
            className="w-full"
            onClick={() => {
              const id = stop.id;
              onClose();
              onQuickAddExpenseForStop(id);
            }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Log an Expense in {stop.name}
          </Button>
        )}
      </div>
    )}
  </Drawer>
);
