import React, { useEffect, useRef } from 'react';

export default function SuccessAlert({
  message,
  onDismiss,
  resetKey,
  className = '',
}) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!message) return undefined;

    const timeoutId = window.setTimeout(() => onDismissRef.current(), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [message, resetKey]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-between gap-3 rounded-xl border-2 border-on-surface bg-success-container px-4 py-2 font-dm text-sm text-on-success-container ${className}`}
    >
      <span className="min-w-0 flex-1 break-words">{message}</span>
      <button
        type="button"
        aria-label="Dismiss success message"
        onClick={onDismiss}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-on-surface bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container-high"
      >
        <span className="material-symbols-outlined text-lg" aria-hidden="true">
          close
        </span>
      </button>
    </div>
  );
}
