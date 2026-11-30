import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApplications, updateApplicationStatus } from '../api/applications';
import AddApplicationModal from '../components/applications/AddApplicationModal';

const BOARD_STATUSES = [
  'WISHLIST',
  'APPLIED',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
];

const PAGE_SIZE = 100;
const SORT_ORDER = 'updated_at_desc';

const STATUS_STYLES = {
  WISHLIST: 'bg-primary-fixed text-on-primary-fixed-variant',
  APPLIED: 'bg-info-container text-on-info-container',
  INTERVIEW: 'bg-secondary-fixed text-on-secondary-fixed-variant',
  OFFER: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  REJECTED: 'bg-error-container text-on-error-container',
};

function formatStatus(status) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function formatDate(value) {
  if (!value) return '';

  const date = new Date(
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? `${value}T00:00:00`
      : value
  );

  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function getPageData(response) {
  if (
    !Array.isArray(response?.applications) ||
    !Number.isInteger(response?.pagination?.totalPages) ||
    response.pagination.totalPages < 0
  ) {
    throw new Error('The server returned applications in an unexpected format.');
  }

  return response;
}

export default function Board() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isAddApplicationOpen, setIsAddApplicationOpen] = useState(false);
  const [selectedInitialStatus, setSelectedInitialStatus] = useState('WISHLIST');
  const [pendingStatusUpdates, setPendingStatusUpdates] = useState(() => new Set());
  const [statusUpdateError, setStatusUpdateError] = useState('');
  const [draggedApplicationId, setDraggedApplicationId] = useState(null);
  const [dropTargetStatus, setDropTargetStatus] = useState(null);
  const pendingStatusUpdatesRef = useRef(new Set());

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    setApplications([]);

    try {
      const params = { page: 1, limit: PAGE_SIZE, sort: SORT_ORDER };
      const firstPage = getPageData(await getApplications(params));
      const { totalPages } = firstPage.pagination;

      if (totalPages <= 1) {
        setApplications(firstPage.applications);
        return;
      }

      const remainingPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, index) =>
          getApplications({ ...params, page: index + 2 }).then(getPageData)
        )
      );

      setApplications([
        ...firstPage.applications,
        ...remainingPages.flatMap((page) => page.applications),
      ]);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load your applications. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const applicationsByStatus = useMemo(
    () =>
      Object.fromEntries(
        BOARD_STATUSES.map((status) => [
          status,
          applications.filter((application) => application.status === status),
        ])
      ),
    [applications]
  );

  function openAddApplication(status = 'WISHLIST') {
    setSelectedInitialStatus(status);
    setIsAddApplicationOpen(true);
  }

  function closeAddApplication() {
    setIsAddApplicationOpen(false);
    setSelectedInitialStatus('WISHLIST');
  }

  const handleApplicationCreated = useCallback(() => {
    setIsAddApplicationOpen(false);
    setSelectedInitialStatus('WISHLIST');
    loadApplications();
  }, [loadApplications]);

  const handleStatusUpdate = useCallback(async (applicationId, nextStatus) => {
    if (
      !BOARD_STATUSES.includes(nextStatus) ||
      pendingStatusUpdatesRef.current.has(applicationId)
    ) {
      return;
    }

    const application = applications.find((item) => item.id === applicationId);
    if (!application || application.status === nextStatus) return;

    const previousStatus = application.status;
    const nextPendingUpdates = new Set(pendingStatusUpdatesRef.current);
    nextPendingUpdates.add(applicationId);
    pendingStatusUpdatesRef.current = nextPendingUpdates;
    setPendingStatusUpdates(nextPendingUpdates);
    setStatusUpdateError('');
    setApplications((current) =>
      current.map((item) =>
        item.id === applicationId ? { ...item, status: nextStatus } : item
      )
    );

    try {
      await updateApplicationStatus(applicationId, nextStatus);
    } catch (requestError) {
      setApplications((current) =>
        current.map((item) =>
          item.id === applicationId
            ? { ...item, status: previousStatus }
            : item
        )
      );
      setStatusUpdateError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to update the application status. Please try again.'
      );
    } finally {
      const remainingPendingUpdates = new Set(pendingStatusUpdatesRef.current);
      remainingPendingUpdates.delete(applicationId);
      pendingStatusUpdatesRef.current = remainingPendingUpdates;
      setPendingStatusUpdates(remainingPendingUpdates);
    }
  }, [applications]);

  function handleCardDragStart(event, applicationId) {
    if (
      pendingStatusUpdatesRef.current.has(applicationId) ||
      event.target.closest?.('select')
    ) {
      event.preventDefault();
      return;
    }

    event.dataTransfer.setData('text/plain', String(applicationId));
    event.dataTransfer.effectAllowed = 'move';
    setDraggedApplicationId(applicationId);
  }

  function handleColumnDragOver(event, status) {
    if (!BOARD_STATUSES.includes(status)) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDropTargetStatus(status);
  }

  function handleColumnDrop(event, status) {
    event.preventDefault();
    setDropTargetStatus(null);
    setDraggedApplicationId(null);

    if (!BOARD_STATUSES.includes(status)) return;

    const transferredId = event.dataTransfer.getData('text/plain');
    const application = applications.find(
      (item) => String(item.id) === transferredId
    );
    if (!application || application.status === status) return;

    handleStatusUpdate(application.id, status);
  }

  return (
    <main className="w-full flex-1 bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="font-space text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
            Board
          </h1>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => openAddApplication('WISHLIST')}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-on-surface bg-primary-container px-4 py-3 font-space text-sm font-bold text-on-primary shadow-brutal transition-all hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#111111] active:translate-x-[2px] active:translate-y-[2px] active:shadow-brutal-sm"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              add
            </span>
            Add Application
          </button>
        </div>

        {loading && (
          <div
            className="h-24 animate-pulse rounded-2xl border-2 border-on-surface bg-surface-container-lowest shadow-brutal-sm"
            aria-label="Loading applications"
          />
        )}

        {error && (
          <section
            role="alert"
            className="flex flex-col items-start gap-4 rounded-2xl border-2 border-on-surface bg-error-container p-5 shadow-brutal sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-on-error-container">
                error
              </span>
              <div>
                <h2 className="font-space font-bold text-on-error-container">
                  We couldn&apos;t load your applications
                </h2>
                <p className="mt-1 font-dm text-sm text-on-error-container">
                  {error}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadApplications}
              disabled={loading}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-lg">refresh</span>
              Retry
            </button>
          </section>
        )}

        {statusUpdateError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-4 rounded-xl border-2 border-on-surface bg-error-container px-4 py-3 font-dm text-sm text-on-error-container shadow-brutal-sm"
          >
            <p>{statusUpdateError}</p>
            <button
              type="button"
              aria-label="Dismiss status update error"
              onClick={() => setStatusUpdateError('')}
              className="shrink-0 rounded-lg border border-on-surface px-2 py-1 font-bold transition-colors hover:bg-surface-container-lowest"
            >
              Dismiss
            </button>
          </div>
        )}

        {!loading && !error && (
          <div className="w-full min-w-0 overflow-x-auto pb-5">
            <div className="grid auto-cols-[17rem] grid-flow-col gap-4 xl:grid-flow-row xl:grid-cols-5 xl:auto-cols-auto">
              {BOARD_STATUSES.map((status) => {
                const statusApplications = applicationsByStatus[status];

                return (
                  <section
                    key={status}
                    aria-labelledby={`board-${status.toLowerCase()}-heading`}
                    onDragOver={(event) => handleColumnDragOver(event, status)}
                    onDragLeave={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget)) {
                        setDropTargetStatus(null);
                      }
                    }}
                    onDrop={(event) => handleColumnDrop(event, status)}
                    className={`flex min-w-0 flex-col gap-4 rounded-2xl transition-colors ${dropTargetStatus === status ? 'bg-primary-fixed/40 ring-2 ring-primary-container ring-offset-2' : ''}`}
                  >
                    <div
                      className={`flex items-center justify-between gap-3 rounded-2xl border-2 border-on-surface px-4 py-3 shadow-brutal-sm ${STATUS_STYLES[status]}`}
                    >
                      <h2
                        id={`board-${status.toLowerCase()}-heading`}
                        className="truncate font-space text-lg font-bold"
                      >
                        {formatStatus(status)}
                      </h2>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full border-2 border-on-surface bg-surface-container-lowest px-2.5 py-0.5 font-dm text-xs font-bold text-on-surface shadow-brutal-sm">
                          {statusApplications.length}
                        </span>
                        <button
                          type="button"
                          aria-label={`Add application to ${formatStatus(status)}`}
                          aria-haspopup="dialog"
                          onClick={() => openAddApplication(status)}
                          className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-on-surface bg-surface-container-lowest text-on-surface shadow-brutal-sm transition-transform hover:-translate-y-0.5"
                        >
                          <span className="material-symbols-outlined text-lg" aria-hidden="true">
                            add
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-4">
                      {statusApplications.length > 0 ? (
                        statusApplications.map((application) => (
                          <article
                            key={application.id}
                            draggable={!pendingStatusUpdates.has(application.id)}
                            onDragStart={(event) =>
                              handleCardDragStart(event, application.id)
                            }
                            onDragEnd={() => {
                              setDraggedApplicationId(null);
                              setDropTargetStatus(null);
                            }}
                            className={`rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-4 shadow-brutal-sm transition-all ${pendingStatusUpdates.has(application.id) ? 'cursor-wait opacity-70' : draggedApplicationId === application.id ? 'cursor-grabbing opacity-50' : 'cursor-grab hover:-translate-y-0.5'}`}
                          >
                            <Link
                              to={`/applications/${application.id}`}
                              className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:ring-offset-2"
                            >
                              <h3 className="truncate font-space font-bold leading-tight text-on-surface">
                                {application.company}
                              </h3>
                              <p className="mt-1 break-words font-dm text-sm text-on-surface-variant">
                                {application.role}
                              </p>

                              {(application.location || application.follow_up_on) && (
                                <div className="mt-4 flex flex-wrap gap-2">
                                  {application.location && (
                                    <span className="inline-flex items-center gap-1 rounded-xl border-2 border-on-surface bg-surface-container px-2.5 py-1 font-dm text-xs font-semibold text-on-surface">
                                      <span className="material-symbols-outlined text-sm" aria-hidden="true">
                                        location_on
                                      </span>
                                      {application.location}
                                    </span>
                                  )}
                                  {application.follow_up_on && (
                                    <time
                                      dateTime={application.follow_up_on}
                                      className={`inline-flex items-center gap-1 rounded-xl border-2 border-on-surface px-2.5 py-1 font-dm text-xs font-semibold ${STATUS_STYLES[status]}`}
                                    >
                                      <span className="material-symbols-outlined text-sm" aria-hidden="true">
                                        event
                                      </span>
                                      Follow-up: {formatDate(application.follow_up_on)}
                                    </time>
                                  )}
                                </div>
                              )}
                            </Link>

                            <label
                              htmlFor={`application-status-${application.id}`}
                              className="sr-only"
                            >
                              Change status for {application.company} {application.role}
                            </label>
                            <select
                              id={`application-status-${application.id}`}
                              value={application.status}
                              disabled={pendingStatusUpdates.has(application.id)}
                              onChange={(event) =>
                                handleStatusUpdate(application.id, event.target.value)
                              }
                              className="mt-4 w-full rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2 font-dm text-sm font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container disabled:cursor-wait disabled:opacity-70"
                            >
                              {BOARD_STATUSES.map((optionStatus) => (
                                <option key={optionStatus} value={optionStatus}>
                                  {formatStatus(optionStatus)}
                                </option>
                              ))}
                            </select>
                            {pendingStatusUpdates.has(application.id) && (
                              <p className="mt-2 font-dm text-xs text-on-surface-variant" role="status">
                                Updating status…
                              </p>
                            )}
                          </article>
                        ))
                      ) : (
                        <p className="flex min-h-24 items-center justify-center rounded-xl border-2 border-dashed border-outline-variant bg-surface-container-low px-4 py-5 text-center font-dm text-sm text-on-surface-variant">
                          No applications in this stage.
                        </p>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {isAddApplicationOpen && (
        <AddApplicationModal
          onClose={closeAddApplication}
          onCreated={handleApplicationCreated}
          initialStatus={selectedInitialStatus}
        />
      )}
    </main>
  );
}
