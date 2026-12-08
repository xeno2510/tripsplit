import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Member, Trip } from '../types';
import { computeTripAnalytics } from '../lib/analytics';
import { RoundingProofBar } from './expenses/RoundingProofBar';
import { ParticipationRibbon } from './expenses/ParticipationRibbon';
import { DebtFlowGraph } from './balances/DebtFlowGraph';
import { KpiSummaryStrip } from './workspace/KpiSummaryStrip';
import { ErrorBoundary } from './ErrorBoundary';
import { Badge, ConfirmDialog, EmptyState } from './ui';

const demoTrip: Trip = {
  id: 't-demo',
  name: 'Rajasthan Heritage Circuit',
  origin: 'Delhi',
  destination: 'Udaipur',
  start_date: '2026-12-07',
  end_date: '2026-12-12',
  currency: 'INR',
  join_code: 'RAJ2026',
  status: 'active',
  description: null,
  budget_cents: 4000000,
  is_demo: true,
  demo_slug: 'rajasthan-demo',
  closed_at: null,
  admin_pin: null,
  version: 1,
  created_at: '2026-12-07T00:00:00Z',
  updated_at: '2026-12-07T00:00:00Z',
};

const demoMembers: Member[] = [
  {
    id: 'm1',
    trip_id: 't-demo',
    name: 'Aarav Sharma',
    role: 'admin',
    joined_at: '2026-12-07T06:00:00Z',
    left_at: null,
    avatar_color: '#C85D3B',
    upi_id: 'aarav@okaxis',
    email: null,
    note: null,
  },
  {
    id: 'm2',
    trip_id: 't-demo',
    name: 'Neha Kapoor',
    role: 'member',
    joined_at: '2026-12-10T10:00:00Z',
    left_at: null,
    avatar_color: '#0D7377',
    upi_id: null,
    email: null,
    note: null,
  },
];

describe('UI component rendering & WCAG ARIA contracts', () => {
  it('RoundingProofBar renders exact match status with polite aria-live region', () => {
    const html = renderToStaticMarkup(
      <RoundingProofBar
        totalCents={100000}
        sumCents={100000}
        diffCents={0}
        valid={true}
        splitType="equal"
        pctSum={100}
        remainderCount={1}
        baseCurrency="INR"
      />
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('+1 minor unit');
    expect(html).toContain('₹1,000.00');
  });

  it('RoundingProofBar renders remaining discrepancy when exact split is incomplete', () => {
    const html = renderToStaticMarkup(
      <RoundingProofBar
        totalCents={50000}
        sumCents={40000}
        diffCents={10000}
        valid={false}
        splitType="exact"
        pctSum={0}
        remainderCount={0}
        baseCurrency="INR"
      />
    );
    expect(html).toContain('₹100.00 left');
  });

  it('RoundingProofBar returns empty markup when totalCents is zero', () => {
    const html = renderToStaticMarkup(
      <RoundingProofBar
        totalCents={0}
        sumCents={0}
        diffCents={0}
        valid={true}
        splitType="equal"
        pctSum={100}
        remainderCount={0}
        baseCurrency="INR"
      />
    );
    expect(html).toBe('');
  });

  it('ConfirmDialog renders accessible modal dialog markup when open and empty when closed', () => {
    const closed = renderToStaticMarkup(
      <ConfirmDialog
        open={false}
        title="Delete expense"
        message="Are you sure?"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />
    );
    expect(closed).toBe('');

    const open = renderToStaticMarkup(
      <ConfirmDialog
        open={true}
        title="Delete expense"
        message="This action recalculates live balances."
        confirmLabel="Delete now"
        cancelLabel="Keep"
        tone="danger"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />
    );
    expect(open).toContain('role="dialog"');
    expect(open).toContain('aria-modal="true"');
    expect(open).toContain('Delete expense');
    expect(open).toContain('Delete now');
    expect(open).toContain('Keep');
  });

  it('ParticipationRibbon displays full-trip and late-joiner day badges accurately', () => {
    const html = renderToStaticMarkup(
      <ParticipationRibbon trip={demoTrip} members={demoMembers} days={6} />
    );
    expect(html).toContain('Aarav');
    expect(html).toContain('Neha');
    expect(html).toContain('Full trip');
    expect(html).toContain('Joined D4');
  });

  it('DebtFlowGraph renders accessible SVG with role="img" and <title>', () => {
    const html = renderToStaticMarkup(
      <DebtFlowGraph
        members={demoMembers}
        transfers={[{ fromId: 'm2', toId: 'm1', amountCents: 150000 }]}
        currency="INR"
        accent="teal"
        emptyLabel="All settled"
      />
    );
    expect(html).toContain('role="img"');
    expect(html).toContain('<title>');
    expect(html).toContain('₹1,500');
  });

  it('KpiSummaryStrip renders accessible metric buttons and budget progressbar', () => {
    const analytics = computeTripAnalytics(demoTrip, demoMembers, [], [], []);
    const html = renderToStaticMarkup(
      <KpiSummaryStrip
        trip={demoTrip}
        analytics={analytics}
        expenseCount={0}
        stopCount={5}
        memberCount={2}
        currentMember={demoMembers[0]}
        myBalance={analytics.balances[0]}
        budgetPct={42.5}
        onSelectTab={vi.fn()}
      />
    );
    expect(html).toContain('aria-label="Trip summary metrics"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="43"');
    expect(html).toContain('5 stops');
    expect(html).toContain('1 late joiner');
  });

  it('ErrorBoundary renders children when no error occurs', () => {
    const html = renderToStaticMarkup(
      <ErrorBoundary>
        <div>Healthy Workspace</div>
      </ErrorBoundary>
    );
    expect(html).toContain('Healthy Workspace');
  });

  it('Badge and EmptyState primitives render semantic content cleanly', () => {
    expect(renderToStaticMarkup(<Badge tone="teal">Zero-Sum ✓</Badge>)).toContain('Zero-Sum ✓');
    const empty = renderToStaticMarkup(
      <EmptyState icon={<span>*</span>} title="No expenses yet" description="Add your first bill." />
    );
    expect(empty).toContain('No expenses yet');
    expect(empty).toContain('Add your first bill.');
  });
});
