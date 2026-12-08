import React, { useEffect, useId, useRef } from 'react';
import {
  BedDouble,
  Bike,
  Bus,
  Car,
  CheckCircle2,
  Compass,
  Footprints,
  Info,
  Plane,
  Receipt,
  Ship,
  ShoppingBag,
  TrainFront,
  Utensils,
  AlertTriangle,
  X,
} from 'lucide-react';
import type { ExpenseCategory, TravelMode } from '../types';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export const BrandMark: React.FC<{ size?: number; className?: string }> = ({
  size = 34,
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="36" height="36" rx="10" fill="#C85A32" />
    <path
      d="M10.5 25.5L16.8 16.2L25.5 11.2"
      stroke="#FAF8F4"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray="1 0"
    />
    <path
      d="M16.8 16.2L24.8 23.2"
      stroke="#FAE3D7"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeDasharray="2.5 3"
    />
    <circle cx="10.5" cy="25.5" r="3" fill="#FAF8F4" />
    <circle cx="16.8" cy="16.2" r="2.7" fill="#FAF8F4" />
    <circle cx="25.5" cy="11.2" r="3" fill="#FAF8F4" />
    <circle cx="24.8" cy="23.2" r="2.2" fill="#FAE3D7" />
  </svg>
);

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const Avatar: React.FC<{
  name: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  ring?: boolean;
  dimmed?: boolean;
  className?: string;
}> = ({ name, color = '#C85A32', size = 'md', ring, dimmed, className }) => {
  const sizes = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-7 h-7 text-[11px]',
    md: 'w-9 h-9 text-xs',
    lg: 'w-11 h-11 text-sm',
  };
  return (
    <span
      title={name}
      style={{ backgroundColor: color }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none',
        sizes[size],
        ring && 'ring-2 ring-white',
        dimmed && 'opacity-45 grayscale',
        className
      )}
    >
      {getInitials(name)}
    </span>
  );
};

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'teal';
    size?: 'xs' | 'sm' | 'md' | 'lg';
  }
> = ({ variant = 'primary', size = 'md', className, children, ...props }) => {
  const variants = {
    primary:
      'bg-terra-600 text-white hover:bg-terra-700 active:bg-terra-800 shadow-sm disabled:opacity-50',
    secondary:
      'bg-white text-ink border border-sandstone hover:bg-linen hover:border-sanddark active:bg-sandstone/60 disabled:opacity-50',
    ghost:
      'bg-transparent text-slatewarm hover:bg-linen hover:text-ink disabled:opacity-50',
    danger:
      'bg-rose-600 text-white hover:bg-rose-700 shadow-sm disabled:opacity-50',
    teal:
      'bg-tealdeep-600 text-white hover:bg-tealdeep-700 shadow-sm disabled:opacity-50',
  };
  const sizes = {
    xs: 'px-2.5 py-1 text-xs rounded-lg gap-1',
    sm: 'px-3 py-1.5 text-xs font-medium rounded-lg gap-1.5',
    md: 'px-4 py-2 text-sm font-medium rounded-xl gap-2',
    lg: 'px-5 py-2.5 text-sm font-semibold rounded-xl gap-2',
  };
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-terra-500/40 disabled:cursor-not-allowed whitespace-nowrap',
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </button>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'neutral' | 'terra' | 'teal' | 'rose' | 'amber' | 'indigo';
  className?: string;
}> = ({ children, tone = 'neutral', className }) => {
  const tones = {
    neutral: 'bg-linen text-slatewarm border-sandstone',
    terra: 'bg-terra-50 text-terra-700 border-terra-200',
    teal: 'bg-tealdeep-50 text-tealdeep-700 border-emerald-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
};

export const TravelModeIcon: React.FC<{ mode: TravelMode; className?: string }> = ({
  mode,
  className = 'w-4 h-4',
}) => {
  switch (mode) {
    case 'train':
      return <TrainFront className={className} />;
    case 'bus':
      return <Bus className={className} />;
    case 'flight':
      return <Plane className={className} />;
    case 'bike':
      return <Bike className={className} />;
    case 'walk':
      return <Footprints className={className} />;
    case 'ferry':
      return <Ship className={className} />;
    case 'car':
    default:
      return <Car className={className} />;
  }
};

export const CategoryIcon: React.FC<{ category: ExpenseCategory; className?: string }> = ({
  category,
  className = 'w-4 h-4',
}) => {
  switch (category) {
    case 'stay':
      return <BedDouble className={className} />;
    case 'food':
      return <Utensils className={className} />;
    case 'transport':
      return <Car className={className} />;
    case 'activities':
      return <Compass className={className} />;
    case 'shopping':
      return <ShoppingBag className={className} />;
    case 'other':
    default:
      return <Receipt className={className} />;
  }
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function useAccessibleDialog(
  open: boolean,
  onClose: () => void,
  panelRef: React.RefObject<HTMLDivElement | null>
) {
  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus the panel or first focusable descendant when opening
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const first = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (first ?? panel).focus({ preventScroll: true });
    }, 0);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const nodes = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);
        if (nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [open, onClose, panelRef]);
}

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'md', children }) => {
  const titleId = useId();
  const subtitleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog(open, onClose, panelRef);

  if (!open) return null;

  const widths = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-xl',
    xl: 'max-w-2xl',
    '2xl': 'max-w-3xl',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Dismiss ${title}`}
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[2px] cursor-default focus:outline-none"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        tabIndex={-1}
        className={cn(
          'relative z-10 w-full bg-white rounded-t-2xl sm:rounded-2xl border border-sandstone shadow-elevated max-h-[92vh] flex flex-col animate-slide-up overflow-hidden focus:outline-none',
          widths[maxWidth]
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-sandstone bg-alabaster/70">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-lg font-semibold text-ink tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p id={subtitleId} className="text-xs text-stonewarm mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stonewarm hover:bg-linen hover:text-ink transition-colors"
            aria-label={`Close ${title}`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onCancel,
  onConfirm,
}) => (
  <Modal open={open} onClose={onCancel} title={title} maxWidth="sm">
    <div className="space-y-4">
      <p className="text-sm text-slatewarm leading-relaxed">{message}</p>
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant={tone === 'danger' ? 'danger' : 'primary'}
          size="sm"
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </div>
  </Modal>
);

export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children }) => {
  const titleId = useId();
  const subtitleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog(open, onClose, panelRef);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end animate-fade-in">
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Dismiss ${title}`}
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[2px] cursor-default focus:outline-none"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        tabIndex={-1}
        className="relative z-10 w-full max-w-lg bg-white h-full border-l border-sandstone shadow-elevated flex flex-col animate-slide-left focus:outline-none"
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-sandstone bg-alabaster/80">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-lg font-semibold text-ink tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p id={subtitleId} className="text-xs text-stonewarm mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stonewarm hover:bg-linen hover:text-ink transition-colors"
            aria-label={`Close ${title}`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 px-5 py-4">{children}</div>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="rounded-2xl border border-dashed border-sanddark bg-white/70 px-6 py-12 text-center">
    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-linen text-slatewarm">
      {icon}
    </div>
    <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
    <p className="mx-auto mt-1 max-w-sm text-sm text-stonewarm">{description}</p>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export const ToastStack: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="no-print fixed bottom-20 sm:bottom-5 right-4 left-4 sm:left-auto z-[60] flex flex-col gap-2 sm:w-96 pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          aria-live={t.tone === 'error' ? 'assertive' : 'polite'}
          className={cn(
            'pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-elevated text-sm animate-slide-up',
            t.tone === 'success' && 'bg-white border-emerald-200 text-ink',
            t.tone === 'error' && 'bg-rose-50 border-rose-200 text-rose-900',
            t.tone === 'info' && 'bg-white border-sandstone text-ink'
          )}
        >
          {t.tone === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-tealdeep-600 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          {t.tone === 'error' && (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          {t.tone === 'info' && (
            <Info className="w-4 h-4 text-terra-600 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span className="flex-1 leading-snug">{t.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="text-stonewarm hover:text-ink p-0.5"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
};
