import React, { useEffect, useRef, useState } from 'react';
import { updateApplication } from '../../api/applications';
import ApplicationForm from './ApplicationForm';

function toDateInputValue(value) {
  return value ? String(value).slice(0, 10) : '';
}

export default function EditApplicationModal({ application, onClose, onUpdated }) {
  const dialogRef = useRef(null);
  const submissionLock = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const initialValues = {
    company: application.company || '',
    role: application.role || '',
    location: application.location || '',
    jobUrl: application.job_url || '',
    salary: application.salary || '',
    status: application.status,
    appliedOn: toDateInputValue(application.applied_on),
    followUpOn: toDateInputValue(application.follow_up_on),
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  async function handleSubmit(payload) {
    if (submissionLock.current) return;

    submissionLock.current = true;
    setIsSubmitting(true);
    setSubmissionError('');

    try {
      await updateApplication(application.id, payload);
    } catch (requestError) {
      submissionLock.current = false;
      setIsSubmitting(false);
      setSubmissionError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to update this application. Please try again.'
      );
      return;
    }

    onUpdated();
    onClose();
  }

  function handleCancel(event) {
    event.preventDefault();
    if (!isSubmitting) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="edit-application-title"
      aria-describedby="edit-application-description"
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
              id="edit-application-title"
              className="font-space text-xl font-bold tracking-tight text-on-surface sm:text-2xl"
            >
              Edit application
            </h2>
            <p
              id="edit-application-description"
              className="mt-1 font-dm text-sm text-on-surface-variant"
            >
              Update the details for this role.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close edit application dialog"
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
            initialValues={initialValues}
            submitLabel="Save Changes"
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
