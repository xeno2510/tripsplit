import { useCallback, useRef, useState } from 'react';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

interface PendingConfirm extends ConfirmOptions {
  open: boolean;
}

/**
 * Promise-based accessible replacement for native blocking `window.confirm()`.
 * Pair with `<ConfirmDialog {...dialogProps} />` from `src/components/ui.tsx`.
 */
export function useConfirm() {
  const [state, setState] = useState<PendingConfirm>({
    open: false,
    title: '',
    message: '',
  });
  const resolverRef = useRef<((accepted: boolean) => void) | null>(null);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    // Resolve any orphaned dialog conservatively as canceled
    resolverRef.current?.(false);
    setState({ ...options, open: true });
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const handleClose = useCallback((accepted: boolean) => {
    setState((prev) => ({ ...prev, open: false }));
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(accepted);
  }, []);

  return {
    confirm,
    confirmDialogProps: {
      open: state.open,
      title: state.title,
      message: state.message,
      confirmLabel: state.confirmLabel,
      cancelLabel: state.cancelLabel,
      tone: state.tone,
      onCancel: () => handleClose(false),
      onConfirm: () => handleClose(true),
    },
  };
}
