import React, { useEffect, useRef, useState } from 'react';
import { createApplication } from '../../api/applications';
import ApplicationForm from './ApplicationForm';

export default function AddApplicationModal({
  onClose,
  onCreated,
  initialStatus = 'WISHLIST',
}) {
  const dialogRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  function handleCancel(event) {
    event.preventDefault();
    if (!isSubmitting) onClose();
  }

  async function handleSubmit(payload) {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubmissionError('');

    try {
      await createApplication(payload);
      onCreated();
    } catch (requestError) {
      setSubmissionError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to add this application. Please try again.'
      );
      setIsSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="add-application-title"
      aria-describedby="add-application-description"
      onCancel={handleCancel}
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-0 text-on-surface shadow-brutal backdrop:bg-black/50"
    >
      <div className="max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b-2 border-on-surface bg-surface-container-lowest px-5 py-4 sm:px-7">
          <div>
            <h2
              id="add-application-title"
              className="font-space text-xl font-bold tracking-tight text-on-surface sm:text-2xl"
            >
              Add an application
            </h2>
            <p
              id="add-application-description"
              className="mt-1 font-dm text-sm text-on-surface-variant"
            >
              Save a role and keep your job search organized.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close add application dialog"
            disabled={isSubmitting}
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-on-surface bg-surface-container-low text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="p-5 sm:p-7">
          <ApplicationForm
            key={initialStatus}
            initialValues={{ status: initialStatus }}
            onSubmit={handleSubmit}
            onCancel={onClose}
            isSubmitting={isSubmitting}
            submissionError={submissionError}
            onClearSubmissionError={() => setSubmissionError('')}
          />
        </div>
      </div>
    </dialog>
  );
}
