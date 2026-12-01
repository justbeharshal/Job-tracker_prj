import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  addNote,
  deleteApplication,
  deleteNote,
  getApplicationById,
  updateApplicationStatus,
} from '../api/applications';
import EditApplicationModal from '../components/applications/EditApplicationModal';
import Modal from '../components/Modal';
import { formatStatusHistoryTimestamp } from '../utils/dateTime';

const STATUSES = [
  { value: 'WISHLIST', label: 'Wishlist' },
  { value: 'APPLIED', label: 'Applied' },
  { value: 'INTERVIEW', label: 'Interview' },
  { value: 'OFFER', label: 'Offer' },
  { value: 'REJECTED', label: 'Rejected' },
];

const STATUS_STYLES = {
  WISHLIST: 'bg-primary-fixed text-on-primary-fixed-variant',
  APPLIED: 'bg-info-container text-on-info-container',
  INTERVIEW: 'bg-secondary-fixed text-on-secondary-fixed-variant',
  OFFER: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  REJECTED: 'bg-error-container text-on-error-container',
};

function isApplicationDetail(data) {
  return (
    data &&
    data.application &&
    Array.isArray(data.notes) &&
    Array.isArray(data.statusHistory)
  );
}

function formatStatus(status) {
  return STATUSES.find((item) => item.value === status)?.label || 'Unknown';
}

function formatDate(value) {
  if (!value) return 'Not provided';

  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function formatTimestamp(value) {
  if (!value) return 'Time unavailable';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function getSafeJobUrl(value) {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function sortHistoryChronologically(history) {
  return [...history].sort((left, right) => {
    const dateDifference =
      new Date(left.changed_at).getTime() - new Date(right.changed_at).getTime();
    if (Number.isFinite(dateDifference) && dateDifference !== 0) return dateDifference;
    return Number(left.id || 0) - Number(right.id || 0);
  });
}

function DetailField({ icon, label, value, tone = 'default' }) {
  const iconTone =
    tone === 'primary'
      ? 'bg-primary-fixed text-on-primary-fixed-variant'
      : tone === 'secondary'
        ? 'bg-secondary-fixed text-on-secondary-fixed'
        : 'bg-tertiary-fixed text-on-tertiary-fixed';

  return (
    <div className="flex min-w-0 items-start gap-3 rounded-xl border-2 border-on-surface bg-surface-container-low p-3">
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-on-surface ${iconTone}`}
      >
        <span className="material-symbols-outlined" aria-hidden="true">
          {icon}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-dm text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
          {label}
        </p>
        <div className="mt-1 break-words font-dm text-sm font-semibold text-on-surface">
          {value || 'Not provided'}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-lg border-2 border-on-surface px-2.5 py-1 font-dm text-xs font-bold shadow-brutal-sm ${STATUS_STYLES[status] || 'bg-surface-container-high text-on-surface-variant'
        }`}
    >
      {formatStatus(status)}
    </span>
  );
}

function sortNotesNewestFirst(notes) {
  return [...notes].sort(
    (left, right) =>
      new Date(right.created_at).getTime() - new Date(left.created_at).getTime()
  );
}

export default function ApplicationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const applicationId = Number(id);
  const validId = /^\d+$/.test(id || '') && Number.isSafeInteger(applicationId) && applicationId > 0;
  const currentApplicationIdRef = useRef(applicationId);
  currentApplicationIdRef.current = applicationId;
  const statusRequestLock = useRef(false);
  const noteRequestLock = useRef(false);
  const noteDeleteRequestLock = useRef(false);
  const deleteRequestLock = useRef(false);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [isStatusHistoryOpen, setIsStatusHistoryOpen] = useState(false);
  const [statusHistoryLoading, setStatusHistoryLoading] = useState(false);
  const [statusHistoryError, setStatusHistoryError] = useState('');
  const [statusHistoryDetail, setStatusHistoryDetail] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [noteError, setNoteError] = useState('');
  const [notesSuccess, setNotesSuccess] = useState('');
  const [noteToDelete, setNoteToDelete] = useState(null);
  const [isDeletingNote, setIsDeletingNote] = useState(false);
  const [deleteNoteError, setDeleteNoteError] = useState('');

  useEffect(() => {
    if (!statusNotice) return undefined;

    const timeoutId = window.setTimeout(() => setStatusNotice(''), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [statusNotice]);

  useEffect(() => {
    if (!notesSuccess) return undefined;

    const timeoutId = window.setTimeout(() => setNotesSuccess(''), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [notesSuccess]);

  useEffect(() => {
    setNoteContent('');
    setNoteError('');
    setNotesSuccess('');
    setNoteToDelete(null);
    setDeleteNoteError('');
    setIsStatusHistoryOpen(false);
    setStatusHistoryLoading(false);
    setStatusHistoryError('');
    setStatusHistoryDetail(null);
  }, [applicationId]);

  useEffect(() => {
    let active = true;

    if (!validId) {
      setDetail(null);
      setLoading(false);
      setError('This application ID is invalid.');
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError('');

    getApplicationById(applicationId)
      .then((result) => {
        if (!active) return;
        if (!isApplicationDetail(result)) {
          throw new Error('The server returned application details in an unexpected format.');
        }
        setDetail(result);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load this application. Please try again.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applicationId, validId, refreshVersion]);

  async function handleStatusChange(event) {
    const nextStatus = event.target.value;
    const currentApplication =
      detail?.application?.id === applicationId ? detail.application : null;
    if (
      !currentApplication ||
      nextStatus === currentApplication.status ||
      statusRequestLock.current
    ) {
      return;
    }

    statusRequestLock.current = true;
    setIsUpdatingStatus(true);
    setStatusError('');
    setStatusNotice('');

    try {
      const result = await updateApplicationStatus(applicationId, nextStatus);
      if (!result?.application) {
        throw new Error('The server did not return the updated application.');
      }

      if (currentApplicationIdRef.current !== applicationId) return;
      setDetail((current) =>
        current?.application?.id === applicationId
          ? { ...current, application: result.application }
          : current
      );

      try {
        const refreshed = await getApplicationById(applicationId);
        if (
          !isApplicationDetail(refreshed) ||
          Number(refreshed.application.id) !== applicationId
        ) {
          throw new Error('The server returned application details in an unexpected format.');
        }
        if (currentApplicationIdRef.current === applicationId) {
          setDetail(refreshed);
          setStatusHistoryDetail(refreshed);
          setStatusNotice('Application stage updated.');
        }
      } catch {
        if (currentApplicationIdRef.current === applicationId) {
          setStatusNotice(
            'Application stage updated. The timeline will refresh when details are reloaded.'
          );
        }
      }
    } catch (requestError) {
      if (currentApplicationIdRef.current !== applicationId) return;
      const message =
        requestError.response?.data?.message ||
        requestError.message ||
        'Unable to update the application stage.';

      try {
        const refreshed = await getApplicationById(applicationId);
        if (
          isApplicationDetail(refreshed) &&
          Number(refreshed.application.id) === applicationId &&
          currentApplicationIdRef.current === applicationId
        ) {
          setDetail(refreshed);
          if (refreshed.application.status === nextStatus) {
            setStatusNotice('Application stage updated.');
            return;
          }
        }
      } catch {
        if (currentApplicationIdRef.current !== applicationId) return;
        setStatusError(
          `${message} Could not confirm the current stage; reload the page to check.`
        );
        return;
      }

      if (currentApplicationIdRef.current === applicationId) {
        setStatusError(message);
      }
    } finally {
      statusRequestLock.current = false;
      setIsUpdatingStatus(false);
    }
  }

  async function handleAddNote(event) {
    event.preventDefault();
    const content = noteContent.trim();
    if (!content) {
      setNoteError('Enter a note before adding it.');
      setNotesSuccess('');
      return;
    }
    if (content.length > 5000) {
      setNoteError('Notes must be 5000 characters or fewer.');
      setNotesSuccess('');
      return;
    }
    if (noteRequestLock.current) return;

    const targetApplicationId = applicationId;
    noteRequestLock.current = true;
    setIsAddingNote(true);
    setNoteError('');
    setNotesSuccess('');

    try {
      const note = await addNote(targetApplicationId, content);
      if (!note || Number(note.application_id) !== targetApplicationId) {
        throw new Error('The server returned a note for an unexpected application.');
      }

      if (currentApplicationIdRef.current === targetApplicationId) {
        setDetail((current) =>
          current?.application?.id === targetApplicationId
            ? { ...current, notes: sortNotesNewestFirst([...current.notes, note]) }
            : current
        );
        setNoteContent('');
        setNotesSuccess('Note added.');
      }
    } catch (requestError) {
      if (currentApplicationIdRef.current === targetApplicationId) {
        setNoteError(
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to add this note. Please try again.'
        );
      }
    } finally {
      noteRequestLock.current = false;
      setIsAddingNote(false);
    }
  }

  async function handleDeleteNote() {
    if (!noteToDelete || noteDeleteRequestLock.current) return;

    const targetApplicationId = applicationId;
    const targetNote = noteToDelete;
    noteDeleteRequestLock.current = true;
    setIsDeletingNote(true);
    setDeleteNoteError('');
    setNotesSuccess('');

    try {
      await deleteNote(targetNote.id);
      if (currentApplicationIdRef.current === targetApplicationId) {
        setDetail((current) =>
          current?.application?.id === targetApplicationId
            ? {
              ...current,
              notes: current.notes.filter((note) => note.id !== targetNote.id),
            }
            : current
        );
        setNoteToDelete(null);
        setNotesSuccess('Note deleted.');
      }
    } catch (requestError) {
      if (currentApplicationIdRef.current === targetApplicationId) {
        setDeleteNoteError(
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to delete this note. Please try again.'
        );
      }
    } finally {
      noteDeleteRequestLock.current = false;
      setIsDeletingNote(false);
    }
  }

  async function handleDeleteApplication() {
    if (deleteRequestLock.current) return;

    deleteRequestLock.current = true;
    setIsDeleting(true);
    setDeleteError('');

    try {
      await deleteApplication(applicationId);
      navigate('/applications', { replace: true });
    } catch (requestError) {
      setDeleteError(
        requestError.response?.data?.message ||
        requestError.message ||
        'Unable to delete this application. Please try again.'
      );
    } finally {
      deleteRequestLock.current = false;
      setIsDeleting(false);
    }
  }

  function handleEdited() {
    setStatusError('');
    setStatusNotice('');
    setRefreshVersion((version) => version + 1);
  }

  async function loadStatusHistory() {
    if (!validId) return;

    setStatusHistoryLoading(true);
    setStatusHistoryError('');

    try {
      const refreshed = await getApplicationById(applicationId);
      if (
        !isApplicationDetail(refreshed) ||
        Number(refreshed.application.id) !== applicationId
      ) {
        throw new Error('The server returned application details in an unexpected format.');
      }
      if (currentApplicationIdRef.current === applicationId) {
        setStatusHistoryDetail(refreshed);
      }
    } catch (requestError) {
      if (currentApplicationIdRef.current === applicationId) {
        setStatusHistoryError(
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load status history. Please try again.'
        );
      }
    } finally {
      if (currentApplicationIdRef.current === applicationId) {
        setStatusHistoryLoading(false);
      }
    }
  }

  function openStatusHistory() {
    setIsStatusHistoryOpen(true);
    setStatusHistoryDetail(currentDetail);
    loadStatusHistory();
  }

  const currentDetail =
    detail?.application?.id === applicationId ? detail : null;
  const application = currentDetail?.application;
  const statusHistory = currentDetail
    ? sortHistoryChronologically(currentDetail.statusHistory)
    : [];
  const modalStatusHistoryDetail =
    statusHistoryDetail?.application?.id === applicationId
      ? statusHistoryDetail
      : currentDetail;
  const modalStatusHistory = modalStatusHistoryDetail
    ? sortHistoryChronologically(modalStatusHistoryDetail.statusHistory)
    : [];
  const safeJobUrl = getSafeJobUrl(application?.job_url);

  return (
    <main className="w-full flex-1 bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:gap-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/applications"
            className="inline-flex items-center gap-2 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              arrow_back
            </span>
            Back to Applications
          </Link>
        </div>

        {loading ? (
          <section aria-label="Loading application details" className="animate-pulse space-y-5">
            <div className="h-40 rounded-2xl border-2 border-on-surface bg-surface-container-lowest shadow-brutal" />
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="h-80 rounded-2xl border-2 border-on-surface bg-surface-container-lowest shadow-brutal" />
              <div className="h-80 rounded-2xl border-2 border-on-surface bg-surface-container-lowest shadow-brutal" />
            </div>
          </section>
        ) : error ? (
          <section
            role="alert"
            className="rounded-2xl border-2 border-on-surface bg-error-container p-5 shadow-brutal"
          >
            <h1 className="font-space text-xl font-bold text-on-error-container">
              Unable to load application
            </h1>
            <p className="mt-2 font-dm text-sm text-on-error-container">{error}</p>
            {validId && (
              <button
                type="button"
                onClick={() => setRefreshVersion((version) => version + 1)}
                className="mt-4 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2 font-space text-sm font-bold text-on-surface shadow-brutal-sm"
              >
                Retry
              </button>
            )}
          </section>
        ) : application ? (
          <>
            <section className="flex flex-col justify-between gap-5 rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-5 shadow-brutal sm:p-6 lg:flex-row lg:items-center">
              <div className="min-w-0">
                <span className="inline-flex max-w-full truncate rounded-xl border-2 border-on-surface bg-surface-container-high px-3 py-1 font-dm text-xs font-bold uppercase tracking-wide text-on-surface">
                  {application.company}
                </span>
                <h1 className="mt-3 break-words font-space text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
                  {application.role}
                </h1>
              </div>

              <div className="w-full shrink-0 lg:w-56">
                <label
                  htmlFor="application-stage"
                  className="mb-2 block font-dm text-xs font-bold uppercase tracking-wide text-on-surface-variant"
                >
                  Current Stage
                </label>
                <select
                  id="application-stage"
                  value={application.status}
                  onChange={handleStatusChange}
                  disabled={isUpdatingStatus}
                  className={`w-full rounded-2xl border-2 border-on-surface px-4 py-3 font-space text-sm font-bold shadow-brutal-sm focus:outline-none focus:ring-2 focus:ring-primary-container disabled:cursor-wait disabled:opacity-70 ${STATUS_STYLES[application.status] || 'bg-surface-container-low'
                    }`}
                >
                  {STATUSES.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
                {isUpdatingStatus && (
                  <p className="mt-2 font-dm text-xs text-on-surface-variant" role="status">
                    Updating stage…
                  </p>
                )}
                <button
                  type="button"
                  onClick={openStatusHistory}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2.5 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-surface-container-low"
                >
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    history
                  </span>
                  View Status History
                  <span
                    aria-label={`${statusHistory.length} status history entries`}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-on-surface bg-tertiary-fixed font-dm text-xs font-bold leading-none tabular-nums ">
                    {statusHistory.length}
                  </span>
                </button>
              </div>
            </section>

            {(statusError || statusNotice) && (
              <div
                role={statusError ? 'alert' : 'status'}
                className={`flex items-center justify-between gap-3 rounded-xl border-2 border-on-surface px-4 py-2 font-dm text-sm ${statusError
                    ? 'bg-error-container text-on-error-container'
                    : 'bg-success-container text-on-success-container'
                  }`}
              >
                <span>{statusError || statusNotice}</span>
                {statusNotice && (
                  <button
                    type="button"
                    aria-label="Dismiss success message"
                    onClick={() => setStatusNotice('')}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-on-surface bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container-high"
                  >
                    <span className="material-symbols-outlined text-lg" aria-hidden="true">
                      close
                    </span>
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              <div className="flex flex-col gap-5 lg:col-span-5">
                <section className="flex flex-col gap-4 rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-4 shadow-brutal sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-space text-xl font-bold text-on-surface">
                      Role Details
                    </h2>
                  </div>

                  <DetailField
                    icon="location_on"
                    label="Location"
                    value={application.location}
                  />
                  <DetailField
                    icon="payments"
                    label="Salary"
                    value={application.salary}
                    tone="primary"
                  />
                  <div className="flex min-w-0 items-start gap-3 rounded-xl border-2 border-on-surface bg-surface-container-low p-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-on-surface bg-secondary-fixed text-on-secondary-fixed">
                      <span className="material-symbols-outlined" aria-hidden="true">
                        link
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-dm text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
                        Job URL
                      </p>
                      {safeJobUrl ? (
                        <a
                          href={safeJobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 block truncate font-dm text-sm font-bold text-primary hover:underline"
                        >
                          {application.job_url}
                        </a>
                      ) : (
                        <p className="mt-1 break-all font-dm text-sm text-on-surface">
                          {application.job_url || 'Not provided'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <DetailField
                      icon="event"
                      label="Applied On"
                      value={formatDate(application.applied_on)}
                    />
                    <DetailField
                      icon="event_upcoming"
                      label="Follow-Up On"
                      value={formatDate(application.follow_up_on)}
                      tone="primary"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-t-2 border-surface-container pt-4">
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2.5 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined text-lg" aria-hidden="true">
                        edit
                      </span>
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError('');
                        setIsDeleteOpen(true);
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-on-surface bg-error-container px-4 py-2.5 font-space text-sm font-bold text-on-error-container shadow-brutal-sm transition-all hover:-translate-y-0.5"
                    >
                      <span className="material-symbols-outlined text-lg" aria-hidden="true">
                        delete
                      </span>
                      Delete
                    </button>
                  </div>
                </section>
              </div>

              <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
                <section className="flex flex-col gap-4 rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-4 shadow-brutal sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-space text-xl font-bold text-on-surface">
                      Application Notes
                    </h2>
                    <span className="rounded-lg border-2 border-on-surface bg-surface-container-high px-2.5 py-1 font-dm text-xs font-bold text-on-surface">
                      {currentDetail.notes.length}{' '}
                      {currentDetail.notes.length === 1 ? 'Note' : 'Notes'}
                    </span>
                  </div>

                  {notesSuccess && (
                    <div
                      role="status"
                      className="flex items-center justify-between gap-3 rounded-xl border-2 border-on-surface bg-success-container px-4 py-2 font-dm text-sm text-on-success-container"
                    >
                      <span>{notesSuccess}</span>
                      <button
                        type="button"
                        aria-label="Dismiss note success message"
                        onClick={() => setNotesSuccess('')}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-on-surface bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container-high"
                      >
                        <span className="material-symbols-outlined text-lg" aria-hidden="true">
                          close
                        </span>
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleAddNote} className="flex flex-col gap-3">
                    <label className="sr-only" htmlFor="application-note">
                      Add a note
                    </label>
                    <textarea
                      id="application-note"
                      rows={3}
                      maxLength={5000}
                      value={noteContent}
                      onChange={(event) => {
                        setNoteContent(event.target.value);
                        setNoteError('');
                      }}
                      placeholder="Add interview notes, follow-up details, or reminders..."
                      disabled={isAddingNote}
                      className="input-brutal resize-y"
                    />
                    {noteError && (
                      <p role="alert" className="font-dm text-sm text-error">
                        {noteError}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-dm text-xs text-on-surface-variant">
                        {noteContent.length}/5000
                      </span>
                      <button
                        type="submit"
                        disabled={isAddingNote}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-on-surface bg-primary-container px-4 py-2.5 font-space text-sm font-bold text-on-primary shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-lg" aria-hidden="true">
                          add_comment
                        </span>
                        {isAddingNote ? 'Adding…' : 'Add Note'}
                      </button>
                    </div>
                  </form>

                  {currentDetail.notes.length ? (
                    <ul className="flex flex-col gap-3">
                      {sortNotesNewestFirst(currentDetail.notes).map((note) => (
                        <li
                          key={note.id}
                          className="flex flex-col gap-3 rounded-2xl border-2 border-on-surface bg-surface-container-low p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <time
                              dateTime={note.created_at}
                              className="font-dm text-xs font-semibold text-on-surface-variant"
                            >
                              {formatTimestamp(note.created_at)}
                            </time>
                            <button
                              type="button"
                              aria-label="Delete note"
                              onClick={() => {
                                setNoteToDelete(note);
                                setDeleteNoteError('');
                                setNotesSuccess('');
                              }}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-on-surface bg-error-container text-on-error-container transition-colors hover:bg-error hover:text-on-surface"
                            >
                              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                                delete
                              </span>
                            </button>
                          </div>
                          <p className="whitespace-pre-wrap break-words font-dm text-sm leading-relaxed text-on-surface">
                            {note.content}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-xl border-2 border-dashed border-outline-variant bg-surface-container-low px-4 py-6 text-center font-dm text-sm text-on-surface-variant">
                      No notes yet. Add a note to keep important details with this application.
                    </p>
                  )}
                </section>

              </div>
            </div>
          </>
        ) : null}
      </div>

      {isStatusHistoryOpen && (
        <Modal
          title={`Status History · ${modalStatusHistory.length}`}
          icon="history"
          onClose={() => setIsStatusHistoryOpen(false)}
          panelClassName="max-h-[85vh] max-w-2xl overflow-hidden"
        >
          {statusHistoryLoading ? (
            <div
              role="status"
              className="px-5 py-10 text-center font-dm text-sm text-on-surface-variant"
            >
              Loading status history…
            </div>
          ) : statusHistoryError ? (
            <div className="px-5 py-6">
              <p
                role="alert"
                className="rounded-xl border-2 border-on-surface bg-error-container px-4 py-3 font-dm text-sm text-on-error-container"
              >
                {statusHistoryError}
              </p>
              <button
                type="button"
                onClick={loadStatusHistory}
                className="mt-4 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2.5 font-space text-sm font-bold text-on-surface shadow-brutal-sm"
              >
                Retry
              </button>
            </div>
          ) : modalStatusHistory.length ? (
            <div className="max-h-[60vh] overflow-y-auto px-5 pb-2 sm:px-7">
              <ol className="relative flex flex-col">
                {modalStatusHistory.map((entry, index) => (
                  <li
                    key={entry.id}
                    className="relative grid grid-cols-[24px_minmax(0,1fr)] gap-3 py-4"
                  >
                    {index < modalStatusHistory.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-[11px] top-[32px] w-0.5 bg-on-surface"
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className={`relative z-10 mt-1 h-6 w-6 rounded-full border-2 border-on-surface ${STATUS_STYLES[entry.to_status]?.split(' ')[0] ||
                        'bg-surface-container-high'
                        }`}
                    />
                    <article className="min-w-0 border-b-2 border-surface-container pb-4 last:border-b-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <StatusBadge status={entry.to_status} />
                        <time
                          dateTime={entry.changed_at}
                          className="font-dm text-xs font-semibold text-on-surface-variant"
                        >
                          {formatStatusHistoryTimestamp(entry.changed_at)}
                        </time>
                      </div>
                      <p className="mt-2 font-dm text-sm text-on-surface">
                        {entry.from_status
                          ? `${formatStatus(entry.from_status)} → ${formatStatus(entry.to_status)}`
                          : `Application created in ${formatStatus(entry.to_status)}`}
                      </p>
                    </article>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <p className="mx-5 mb-5 rounded-xl border-2 border-dashed border-outline-variant bg-surface-container-low px-4 py-8 text-center font-dm text-sm text-on-surface-variant">
              No status history has been recorded for this application.
            </p>
          )}

        </Modal>
      )}

      {isEditing && application && (
        <EditApplicationModal
          application={application}
          onClose={() => setIsEditing(false)}
          onUpdated={handleEdited}
        />
      )}

      {isDeleteOpen && application && (
        <Modal
          title="Delete application?"
          icon="delete_forever"
          tone="danger"
          onClose={() => {
            if (!isDeleting) setIsDeleteOpen(false);
          }}
        >
          <p className="font-dm text-sm leading-relaxed text-on-surface-variant">
            Permanently delete <strong className="text-on-surface">{application.role}</strong> at{' '}
            <strong className="text-on-surface">{application.company}</strong>? Its notes and status history will also be deleted.
          </p>
          {deleteError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border-2 border-on-surface bg-error-container px-3 py-2 font-dm text-sm text-on-error-container"
            >
              {deleteError}
            </p>
          )}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isDeleting}
              className="rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2.5 font-space text-sm font-bold text-on-surface shadow-brutal-sm disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteApplication}
              disabled={isDeleting}
              className="rounded-xl border-2 border-on-surface bg-error-container px-4 py-2.5 font-space text-sm font-bold text-on-error-container shadow-brutal-sm disabled:opacity-50"
            >
              {isDeleting ? 'Deleting…' : 'Delete application'}
            </button>
          </div>
        </Modal>
      )}

      {noteToDelete && application && (
        <Modal
          title="Delete note?"
          icon="delete_forever"
          tone="danger"
          onClose={() => {
            if (!isDeletingNote) {
              setNoteToDelete(null);
              setDeleteNoteError('');
            }
          }}
        >
          <p className="font-dm text-sm leading-relaxed text-on-surface-variant">
            Delete this note? This action cannot be undone.
          </p>
          <blockquote className="mt-3 max-h-32 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border-2 border-on-surface bg-surface-container-low p-3 font-dm text-sm text-on-surface">
            {noteToDelete.content}
          </blockquote>
          {deleteNoteError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border-2 border-on-surface bg-error-container px-3 py-2 font-dm text-sm text-on-error-container"
            >
              {deleteNoteError}
            </p>
          )}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setNoteToDelete(null);
                setDeleteNoteError('');
              }}
              disabled={isDeletingNote}
              className="rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2.5 font-space text-sm font-bold text-on-surface shadow-brutal-sm disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteNote}
              disabled={isDeletingNote}
              className="rounded-xl border-2 border-on-surface bg-error-container px-4 py-2.5 font-space text-sm font-bold text-on-error-container shadow-brutal-sm disabled:opacity-50"
            >
              {isDeletingNote ? 'Deleting…' : 'Delete note'}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
