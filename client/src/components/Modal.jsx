import React, { useEffect } from 'react';

export default function Modal({ title, icon = 'settings', onClose, children, tone = 'default' }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4 backdrop-blur-sm animate-fade-in"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="w-full max-w-lg animate-pop-in rounded-2xl border-2 border-on-surface bg-surface p-5 shadow-[8px_8px_0_#111111] sm:p-7"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={`material-symbols-outlined flex h-10 w-10 items-center justify-center rounded-xl border-2 border-on-surface ${tone === 'danger' ? 'bg-error-container text-on-error-container' : 'bg-primary-fixed text-on-primary-fixed-variant'}`}>
              {icon}
            </span>
            <h2 id="modal-title" className="font-space text-xl font-bold text-on-surface">
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-on-surface bg-surface-container-lowest transition-transform hover:-rotate-6 hover:bg-surface-container-high"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
