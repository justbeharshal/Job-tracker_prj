import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  deleteApplication,
  getApplications,
} from '../api/applications';
import SuccessAlert from '../components/SuccessAlert';
import AddApplicationModal from '../components/applications/AddApplicationModal';
import EditApplicationModal from '../components/applications/EditApplicationModal';
import Modal from '../components/Modal';

const PAGE_SIZE = 10;
const DEFAULT_SORT = 'updated_at_desc';

const STATUSES = [
  { value: 'WISHLIST', label: 'Wishlist' },
  { value: 'APPLIED', label: 'Applied' },
  { value: 'INTERVIEW', label: 'Interview' },
  { value: 'OFFER', label: 'Offer' },
  { value: 'REJECTED', label: 'Rejected' },
];

const SORT_OPTIONS = [
  { value: 'updated_at_desc', label: 'Recently updated' },
  { value: 'applied_on_desc', label: 'Applied date: newest' },
  { value: 'applied_on_asc', label: 'Applied date: oldest' },
  { value: 'company_asc', label: 'Company: A to Z' },
];

const STATUS_STYLES = {
  WISHLIST: 'bg-primary-fixed text-on-primary-fixed-variant',
  APPLIED: 'bg-info-container text-on-info-container',
  INTERVIEW: 'bg-secondary-fixed text-on-secondary-fixed-variant',
  OFFER: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  REJECTED: 'bg-error-container text-on-error-container',
};

function formatStatus(status) {
  return STATUSES.find((item) => item.value === status)?.label || 'Unknown';
}

function formatDate(value) {
  if (!value) return '—';

  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-lg border-2 border-on-surface px-2.5 py-1 font-dm text-xs font-bold shadow-brutal-sm ${
        STATUS_STYLES[status] || 'bg-surface-container-high text-on-surface-variant'
      }`}
    >
      {formatStatus(status)}
    </span>
  );
}

function ApplicationActions({ application, onEdit, onDelete }) {
  const buttonClass =
    'inline-flex h-9 w-9 items-center justify-center rounded-lg border-2 border-on-surface bg-surface-container-lowest text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5';

  return (
    <div className="flex items-center gap-2">
      <Link
        to={`/applications/${application.id}`}
        aria-label={`View details for ${application.role} at ${application.company}`}
        title="View details"
        className={`${buttonClass} hover:bg-primary-fixed`}
      >
        <span className="material-symbols-outlined text-lg" aria-hidden="true">
          visibility
        </span>
      </Link>
      <button
        type="button"
        onClick={() => onEdit(application)}
        aria-label={`Edit ${application.role} at ${application.company}`}
        title="Edit"
        className={`${buttonClass} hover:bg-tertiary-fixed`}
      >
        <span className="material-symbols-outlined text-lg" aria-hidden="true">
          edit
        </span>
      </button>
      <button
        type="button"
        onClick={() => onDelete(application)}
        aria-label={`Delete ${application.role} at ${application.company}`}
        title="Delete"
        className={`${buttonClass} hover:bg-error-container`}
      >
        <span className="material-symbols-outlined text-lg" aria-hidden="true">
          delete
        </span>
      </button>
    </div>
  );
}

function LoadingState() {
  return (
    <>
      <div className="hidden animate-pulse space-y-3 md:block" aria-label="Loading applications">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-16 rounded-xl bg-surface-container-low" />
        ))}
      </div>
      <div className="space-y-3 animate-pulse md:hidden" aria-label="Loading applications">
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-36 rounded-xl bg-surface-container-low" />
        ))}
      </div>
    </>
  );
}

export default function Applications() {
  const [searchParams, setSearchParams] = useSearchParams();
  const showUpcomingOnly = searchParams.get('filter') === 'upcoming-followups';
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_SIZE,
    totalPages: 0,
  });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [successRevision, setSuccessRevision] = useState(0);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingApplication, setEditingApplication] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const params = { page, limit: PAGE_SIZE, sort };
    if (searchQuery) params.q = searchQuery;
    if (status) params.status = status;
    if (showUpcomingOnly) params.filter = 'upcoming-followups';

    setLoading(true);
    setError('');

    getApplications(params, { signal: controller.signal })
      .then((data) => {
        if (!active) return;

        const resultPagination = data?.pagination;
        if (
          !Array.isArray(data?.applications) ||
          !resultPagination ||
          !Number.isFinite(Number(resultPagination.total)) ||
          !Number.isFinite(Number(resultPagination.page)) ||
          !Number.isFinite(Number(resultPagination.limit)) ||
          !Number.isFinite(Number(resultPagination.totalPages))
        ) {
          throw new Error('The server returned applications in an unexpected format.');
        }

        const totalPages = Number(resultPagination.totalPages);
        if ((totalPages > 0 && page > totalPages) || (totalPages === 0 && page > 1)) {
          setApplications([]);
          setPage(Math.max(1, totalPages));
          return;
        }

        setApplications(data.applications);
        setPagination({
          total: Number(resultPagination.total),
          page: Number(resultPagination.page),
          limit: Number(resultPagination.limit),
          totalPages,
        });
      })
      .catch((requestError) => {
        if (!active || controller.signal.aborted) return;
        setError(
          requestError.response?.data?.message ||
            requestError.message ||
            'Unable to load applications. Please try again.'
        );
      })
      .finally(() => {
        if (active && !controller.signal.aborted) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, searchQuery, status, sort, showUpcomingOnly, refreshVersion]);

  function refreshList() {
    setRefreshVersion((version) => version + 1);
  }

  function handleCreated() {
    setIsAddOpen(false);
    setPage(1);
    setSuccessMessage('Application added successfully.');
    setSuccessRevision((revision) => revision + 1);
    refreshList();
  }

  function handleUpdated() {
    setEditingApplication(null);
    setSuccessMessage('Application updated successfully.');
    setSuccessRevision((revision) => revision + 1);
    refreshList();
  }

  function handleFilterChange(setter, value) {
    setter(value);
    setPage(1);
    setSuccessMessage('');
  }

  function clearUpcomingFilter() {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('filter');
      return next;
    });
    setPage(1);
  }

  function clearAllFilters() {
    setSearchInput('');
    setSearchQuery('');
    setStatus('');
    setSort(DEFAULT_SORT);
    clearUpcomingFilter();
  }

  async function confirmDelete() {
    if (!deleteTarget || isDeleting) return;

    setIsDeleting(true);
    setDeleteError('');

    try {
      await deleteApplication(deleteTarget.id);
      const shouldGoToPreviousPage =
        page > 1 && applications.length === 1;
      setDeleteTarget(null);
      setSuccessMessage('Application deleted successfully.');
      setSuccessRevision((revision) => revision + 1);
      if (shouldGoToPreviousPage) setPage((currentPage) => currentPage - 1);
      refreshList();
    } catch (requestError) {
      setDeleteError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to delete this application. Please try again.'
      );
    } finally {
      setIsDeleting(false);
    }
  }

  function closeDeleteDialog() {
    if (isDeleting) return;
    setDeleteTarget(null);
    setDeleteError('');
  }

  const hasFilters = Boolean(searchQuery || status || showUpcomingOnly);
  const hasCustomControls =
    Boolean(searchInput || searchQuery || status || showUpcomingOnly) ||
    sort !== DEFAULT_SORT ||
    page !== 1;
  const rangeStart = pagination.total
    ? (pagination.page - 1) * pagination.limit + 1
    : 0;
  const rangeEnd = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <main className="w-full flex-1 bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:gap-8 lg:px-8">
        <section className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex -rotate-1 rounded-lg border-2 border-on-surface bg-tertiary-fixed px-2.5 py-1 font-dm text-[11px] font-bold uppercase tracking-wider text-on-tertiary-fixed shadow-brutal-sm">
                Pipeline Tracker
              </span>
              <span className="font-dm text-xs font-semibold text-on-surface-variant">
                {loading ? 'Loading records…' : `${pagination.total} applications`}
              </span>
            </div>
            <h1 className="mt-1 font-space text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
              Applications
            </h1>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
            <label className="relative min-w-0 sm:col-span-2 lg:min-w-[250px]">
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xl text-on-surface-variant">
                search
              </span>
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search company or role..."
                aria-label="Search company or role"
                className="w-full rounded-xl border-2 border-on-surface bg-surface-container-lowest py-2.5 pl-10 pr-4 font-dm text-sm text-on-surface shadow-brutal-sm placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
            </label>

            <label className="sr-only" htmlFor="applications-stage-filter">
              Filter by stage
            </label>
            <select
              id="applications-stage-filter"
              value={status}
              onChange={(event) => handleFilterChange(setStatus, event.target.value)}
              className="min-w-0 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2.5 font-dm text-sm font-bold text-on-surface shadow-brutal-sm focus:outline-none focus:ring-2 focus:ring-primary-container lg:min-w-[150px]"
            >
              <option value="">All Stages</option>
              {STATUSES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="applications-sort">
              Sort applications
            </label>
            <select
              id="applications-sort"
              value={sort}
              onChange={(event) => handleFilterChange(setSort, event.target.value)}
              className="min-w-0 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2.5 font-dm text-sm font-bold text-on-surface shadow-brutal-sm focus:outline-none focus:ring-2 focus:ring-primary-container lg:min-w-[190px]"
            >
              {SORT_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            {hasCustomControls && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center justify-center rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2.5 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-primary-fixed"
              >
                Clear Filters
              </button>
            )}

            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setIsAddOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-on-surface bg-primary-container px-4 py-2.5 font-space text-sm font-bold text-on-primary shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:shadow-brutal"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                add
              </span>
              New Application
            </button>
          </div>
        </section>

        {showUpcomingOnly && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-on-surface bg-tertiary-fixed px-4 py-2 shadow-brutal-sm">
            <p className="font-dm text-sm font-semibold text-on-tertiary-fixed-variant">
              Showing applications with follow-ups today or later.
            </p>
            <button
              type="button"
              onClick={clearUpcomingFilter}
              className="rounded-lg border-2 border-on-surface bg-surface-container-lowest px-3 py-1 font-space text-xs font-bold text-on-surface shadow-brutal-sm transition-transform hover:-translate-y-0.5"
            >
              Clear follow-up filter
            </button>
          </div>
        )}

        <SuccessAlert
          message={successMessage}
          resetKey={successRevision}
          onDismiss={() => setSuccessMessage('')}
        />

        {error ? (
          <section
            role="alert"
            className="flex flex-col items-start justify-between gap-4 rounded-2xl border-2 border-on-surface bg-error-container p-5 shadow-brutal sm:flex-row sm:items-center"
          >
            <div>
              <h2 className="font-space font-bold text-on-error-container">
                We couldn&apos;t load your applications
              </h2>
              <p className="mt-1 font-dm text-sm text-on-error-container">{error}</p>
            </div>
            <button
              type="button"
              onClick={refreshList}
              disabled={loading}
              className="rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:opacity-60"
            >
              Retry
            </button>
          </section>
        ) : (
          <section
            aria-label="Applications list"
            className="overflow-hidden rounded-2xl border-2 border-on-surface bg-surface-container-lowest shadow-brutal"
          >
            {loading ? (
              <div className="p-4 sm:p-6">
                <LoadingState />
              </div>
            ) : applications.length ? (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[850px] border-collapse text-left">
                    <thead>
                      <tr className="border-b-2 border-on-surface bg-surface-container-low">
                        {['Company', 'Role', 'Location', 'Stage', 'Applied On', 'Follow-up On'].map(
                          (heading) => (
                            <th
                              key={heading}
                              scope="col"
                              className="px-4 py-4 font-dm text-xs font-bold uppercase tracking-wider text-on-surface first:pl-5"
                            >
                              {heading}
                            </th>
                          )
                        )}
                        <th
                          scope="col"
                          className="px-5 py-4 text-right font-dm text-xs font-bold uppercase tracking-wider text-on-surface"
                        >
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-surface-container">
                      {applications.map((application) => (
                        <tr
                          key={application.id}
                          className="transition-colors hover:bg-surface-container-low"
                        >
                          <td className="px-4 py-4 pl-5">
                            <Link
                              to={`/applications/${application.id}`}
                              className="flex min-w-[150px] items-center gap-3 rounded focus:outline-none focus:ring-2 focus:ring-primary-container"
                            >
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-on-surface bg-primary-fixed font-space font-bold text-on-primary-fixed">
                                {(application.company || '?').trim().charAt(0).toUpperCase()}
                              </span>
                              <span className="font-space font-bold text-on-surface hover:text-primary">
                                {application.company}
                              </span>
                            </Link>
                          </td>
                          <td className="px-4 py-4 font-dm text-sm text-on-surface">
                            {application.role}
                          </td>
                          <td className="px-4 py-4 font-dm text-sm text-on-surface-variant">
                            {application.location || '—'}
                          </td>
                          <td className="px-4 py-4">
                            <StatusBadge status={application.status} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 font-dm text-sm text-on-surface-variant">
                            {formatDate(application.applied_on)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 font-dm text-sm text-on-surface-variant">
                            {formatDate(application.follow_up_on)}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex justify-end">
                              <ApplicationActions
                                application={application}
                                onEdit={setEditingApplication}
                                onDelete={(item) => {
                                  setDeleteTarget(item);
                                  setDeleteError('');
                                }}
                              />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul className="divide-y-2 divide-surface-container md:hidden">
                  {applications.map((application) => (
                    <li key={application.id} className="p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3">
                        <Link
                          to={`/applications/${application.id}`}
                          className="flex min-w-0 items-center gap-3"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-on-surface bg-primary-fixed font-space text-lg font-bold text-on-primary-fixed">
                            {(application.company || '?').trim().charAt(0).toUpperCase()}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-space font-bold text-on-surface">
                              {application.company}
                            </span>
                            <span className="mt-0.5 block truncate font-dm text-sm text-on-surface-variant">
                              {application.role}
                            </span>
                          </span>
                        </Link>
                        <StatusBadge status={application.status} />
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3 font-dm text-xs text-on-surface-variant">
                        <p>
                          <span className="block font-bold uppercase tracking-wide">Location</span>
                          {application.location || '—'}
                        </p>
                        <p>
                          <span className="block font-bold uppercase tracking-wide">Applied</span>
                          {formatDate(application.applied_on)}
                        </p>
                        <p>
                          <span className="block font-bold uppercase tracking-wide">Follow-up</span>
                          {formatDate(application.follow_up_on)}
                        </p>
                      </div>
                      <div className="mt-4 flex justify-end">
                        <ApplicationActions
                          application={application}
                          onEdit={setEditingApplication}
                          onDelete={(item) => {
                            setDeleteTarget(item);
                            setDeleteError('');
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex min-h-64 flex-col items-center justify-center px-5 py-10 text-center">
                <span className="material-symbols-outlined flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-on-surface bg-primary-fixed text-3xl text-on-primary-fixed-variant shadow-brutal-sm">
                  {hasFilters ? 'search_off' : 'work_off'}
                </span>
                <h2 className="mt-4 font-space text-xl font-bold text-on-surface">
                  {hasFilters ? 'No matching applications' : 'No applications yet'}
                </h2>
                <p className="mt-2 max-w-md font-dm text-sm text-on-surface-variant">
                  {hasFilters
                    ? 'Try another search or clear the current filters.'
                    : 'Add your first application to start tracking your job search.'}
                </p>
                {hasFilters ? (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-5 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2 font-space text-sm font-bold text-on-surface shadow-brutal-sm hover:bg-primary-fixed"
                  >
                    Clear filters
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsAddOpen(true)}
                    className="btn-primary mt-5 w-auto"
                  >
                    Add Application
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {!error && (
          <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-dm text-sm text-on-surface-variant">
              Showing <span className="font-bold text-on-surface">{rangeStart}–{rangeEnd}</span>{' '}
              of <span className="font-bold text-on-surface">{pagination.total}</span> applications
            </p>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <span className="font-dm text-sm font-semibold text-on-surface-variant">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
                  disabled={loading || page <= 1}
                  className="inline-flex items-center gap-1 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                >
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    chevron_left
                  </span>
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPage((currentPage) =>
                      Math.min(pagination.totalPages, currentPage + 1)
                    )
                  }
                  disabled={loading || page >= pagination.totalPages}
                  className="inline-flex items-center gap-1 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                >
                  Next
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    chevron_right
                  </span>
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      {isAddOpen && (
        <AddApplicationModal
          onClose={() => setIsAddOpen(false)}
          onCreated={handleCreated}
        />
      )}

      {editingApplication && (
        <EditApplicationModal
          key={editingApplication.id}
          application={editingApplication}
          onClose={() => setEditingApplication(null)}
          onUpdated={handleUpdated}
        />
      )}

      {deleteTarget && (
        <Modal
          title="Delete application?"
          icon="delete_forever"
          tone="danger"
          onClose={closeDeleteDialog}
        >
          <p className="font-dm text-sm leading-relaxed text-on-surface-variant">
            This will permanently delete the application for{' '}
            <strong className="text-on-surface">{deleteTarget.role}</strong> at{' '}
            <strong className="text-on-surface">{deleteTarget.company}</strong>, including its notes and status history.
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
              onClick={closeDeleteDialog}
              disabled={isDeleting}
              className="rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2.5 font-space text-sm font-bold text-on-surface shadow-brutal-sm disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={isDeleting}
              className="rounded-xl border-2 border-on-surface bg-error px-4 py-2.5 font-space text-sm font-bold text-on-error shadow-brutal-sm disabled:opacity-50"
            >
              {isDeleting ? 'Deleting…' : 'Delete application'}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
