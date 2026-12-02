import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getStats } from "../api/stats";
import { getApplications } from "../api/applications";
import { getRecommendations } from "../api/recommendations";
import AddApplicationModal from "../components/applications/AddApplicationModal";

const STAT_CARDS = [
  {
    label: "Total",
    key: "total",
    icon: "work",
    iconClass: "bg-primary-fixed text-on-primary-fixed-variant",
  },
  {
    label: "Wishlist",
    key: "WISHLIST",
    icon: "bookmark",
    iconClass: "bg-primary-fixed text-on-primary-fixed-variant",
  },
  {
    label: "Applied",
    key: "APPLIED",
    icon: "send",
    iconClass: "bg-info-container text-on-info-container",
  },
  {
    label: "Interview",
    key: "INTERVIEW",
    icon: "forum",
    iconClass: "bg-secondary-fixed text-on-secondary-fixed-variant",
  },
  {
    label: "Offer",
    key: "OFFER",
    icon: "celebration",
    iconClass: "bg-tertiary-fixed text-on-tertiary-fixed-variant",
  },
  {
    label: "Rejected",
    key: "REJECTED",
    icon: "cancel",
    iconClass: "bg-error-container text-on-error-container",
  },
];

const STATUS_STYLES = {
  WISHLIST: "bg-primary-fixed text-on-primary-fixed-variant",
  APPLIED: "bg-info-container text-on-info-container",
  INTERVIEW: "bg-secondary-fixed text-on-secondary-fixed-variant",
  OFFER: "bg-tertiary-fixed text-on-tertiary-fixed-variant",
  REJECTED: "bg-error-container text-on-error-container",
};

function formatStatus(status) {
  if (!status) return "Unknown status";
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function formatDate(value) {
  if (!value) return "Date not set";

  const date = new Date(
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? `${value}T00:00:00`
      : value,
  );

  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function SectionHeading({ icon, children, detail, action }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="material-symbols-outlined text-primary-container">
          {icon}
        </span>
        <h2 className="truncate font-space text-lg font-bold text-on-surface">
          {children}
        </h2>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {detail && (
          <span className="font-dm text-xs font-medium text-on-surface-variant">
            {detail}
          </span>
        )}
        {action}
      </div>
    </div>
  );
}

function EmptyState({ icon, children }) {
  return (
    <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-outline-variant bg-surface-container-low px-4 py-6 text-center">
      <span className="material-symbols-outlined text-3xl text-outline">
        {icon}
      </span>
      <p className="font-dm text-sm text-on-surface-variant">{children}</p>
    </div>
  );
}

// ── Dashboard recommendations preview ────────────────────────────────────────

function RecommendationsPreview() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getRecommendations({ limit: 3 })
      .then((data) => {
        if (!cancelled) setJobs(data.recommendations ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!loading && jobs.length === 0) return null;

  return (
    <section className="rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-4 shadow-brutal sm:p-6">
      <SectionHeading
        icon="auto_awesome"
        action={
          <Link
            to="/recommendations"
            className="inline-flex items-center gap-1 rounded-lg border-2 border-on-surface bg-surface-container-lowest px-2.5 py-1.5 font-space text-xs font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-primary-fixed"
          >
            View all
            <span
              className="material-symbols-outlined text-base"
              aria-hidden="true"
            >
              arrow_forward
            </span>
          </Link>
        }
      >
        Recommended at Other Companies
      </SectionHeading>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {loading
          ? Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-xl bg-surface-container-low"
              />
            ))
          : jobs.map((job) => (
              <a
                key={job.externalId}
                href={job.jobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col gap-1 rounded-xl border-2 border-on-surface bg-surface-container-low p-3 transition-all hover:-translate-y-0.5 hover:bg-primary-fixed hover:shadow-brutal-sm"
              >
                <span className="font-space text-sm font-bold text-on-surface truncate">
                  {job.role}
                </span>
                <span className="font-dm text-xs text-on-surface-variant truncate">
                  {job.company}
                </span>
                {job.location && (
                  <span className="font-dm text-[11px] text-outline truncate">
                    {job.location}
                  </span>
                )}
              </a>
            ))}
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [applications, setApplications] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isAddApplicationOpen, setIsAddApplicationOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [statsData, applicationsData] = await Promise.all([
        getStats(),
        getApplications({ page: 1, limit: 5, sort: "updated_at_desc" }),
      ]);

      if (
        !statsData?.countsByStatus ||
        !Array.isArray(statsData.recentActivity) ||
        !Array.isArray(statsData.upcomingFollowUps) ||
        !Array.isArray(applicationsData?.applications)
      ) {
        throw new Error(
          "The server returned dashboard data in an unexpected format.",
        );
      }

      setStats(statsData);
      setApplications(applicationsData.applications);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to load your dashboard. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleApplicationCreated = useCallback(() => {
    setIsAddApplicationOpen(false);
    setSuccessMessage("Application added successfully.");
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (location.state?.openAddApplication) {
      setIsAddApplicationOpen(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    if (!location.hash) return;
    document
      .getElementById(location.hash.slice(1))
      ?.scrollIntoView({ behavior: "smooth" });
  }, [location.hash]);

  const hasApplications = applications?.length > 0;

  return (
    <main className="w-full flex-1 bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 font-dm text-sm font-semibold uppercase tracking-[0.12em] text-primary">
              Your job search at a glance
            </p>
            <h1 className="font-space text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
              Welcome back{user?.name ? `, ${user.name}` : ""}
            </h1>
            <p className="mt-2 font-dm text-base text-on-surface-variant">
              Keep your applications moving forward.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                setSuccessMessage("");
                setIsAddApplicationOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-2xl border-2 border-on-surface bg-primary-container px-4 py-3 font-space text-sm font-bold text-on-primary shadow-brutal transition-all hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#111111] active:translate-x-[2px] active:translate-y-[2px] active:shadow-brutal-sm"
            >
              <span className="material-symbols-outlined text-lg">add</span>
              Add Application
            </button>
            <span className="inline-flex w-fit items-center gap-2 rounded-full border-2 border-on-surface bg-surface-container-lowest px-3 py-1.5 font-dm text-xs font-bold uppercase tracking-wide text-on-surface shadow-brutal-sm">
              <span className="h-2 w-2 rounded-full bg-primary-container" />
              Dashboard
            </span>
          </div>
        </section>

        {successMessage && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-2xl border-2 border-on-surface bg-success-container px-4 py-2 font-dm text-sm font-semibold text-on-success-container shadow-brutal-sm"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              check_circle
            </span>
            {successMessage}
          </div>
        )}

        {error ? (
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
                  We couldn&apos;t load your dashboard
                </h2>
                <p className="mt-1 font-dm text-sm text-on-error-container">
                  {error}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-4 py-2 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-lg">refresh</span>
              Retry
            </button>
          </section>
        ) : null}

        <section
          id="analytics"
          aria-labelledby="stats-heading"
          className="scroll-mt-24"
        >
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2
                id="stats-heading"
                className="font-space text-xl font-bold text-on-surface"
              >
                Application overview
              </h2>
              <p className="mt-1 font-dm text-sm text-on-surface-variant">
                Your progress across every stage.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
            {loading
              ? STAT_CARDS.map((card) => (
                  <div
                    key={card.key}
                    className="min-h-32 animate-pulse rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-4 shadow-brutal-sm"
                    aria-label={`Loading ${card.label} statistic`}
                  >
                    <div className="mb-5 h-8 w-8 rounded-lg bg-surface-container-high" />
                    <div className="h-7 w-12 rounded bg-surface-container-high" />
                    <div className="mt-2 h-3 w-20 rounded bg-surface-container-high" />
                  </div>
                ))
              : stats &&
                STAT_CARDS.map((card) => {
                  const value =
                    card.key === "total"
                      ? stats.total
                      : stats.countsByStatus[card.key];

                  return (
                    <article
                      key={card.key}
                      className="rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-4 shadow-brutal-sm transition-transform hover:-translate-y-1 sm:p-5"
                    >
                      <span
                        className={`mb-4 flex h-9 w-9 items-center justify-center rounded-xl ${card.iconClass}`}
                      >
                        <span className="material-symbols-outlined text-xl">
                          {card.icon}
                        </span>
                      </span>
                      <p className="font-space text-2xl font-bold leading-none text-on-surface sm:text-3xl">
                        {value}
                      </p>
                      <p className="mt-2 font-dm text-sm font-semibold text-on-surface-variant">
                        {card.label}
                      </p>
                    </article>
                  );
                })}
          </div>
        </section>

        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
          <section
            id="applications"
            className="order-1 flex scroll-mt-24 flex-col rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-4 shadow-brutal sm:p-6"
          >
            <SectionHeading
              icon="work"
              detail={
                !loading && hasApplications
                  ? `${applications.length} shown`
                  : undefined
              }
            >
              Recent Applications
            </SectionHeading>
            <div className="mt-5">
              {loading ? (
                <div
                  className="space-y-3"
                  aria-label="Loading recent applications"
                >
                  {[0, 1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-20 animate-pulse rounded-xl bg-surface-container-low"
                    />
                  ))}
                </div>
              ) : hasApplications ? (
                <ul className="space-y-3">
                  {applications.map((application) => (
                    <li key={application.id}>
                      <Link
                        to={`/applications/${application.id}`}
                        className="flex flex-col gap-3 rounded-xl border-2 border-on-surface bg-surface-container-low p-3 transition-colors hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:ring-offset-2 sm:flex-row sm:items-center sm:justify-between sm:p-4"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="material-symbols-outlined mt-0.5 text-primary-container">
                            business_center
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate font-space font-bold text-on-surface">
                              {application.role}
                            </h3>
                            <p className="truncate font-dm text-sm text-on-surface-variant">
                              {application.company}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1">
                          <span
                            className={`rounded-full px-3 py-1 font-dm text-xs font-bold ${STATUS_STYLES[application.status] || "bg-surface-container-high text-on-surface-variant"}`}
                          >
                            {formatStatus(application.status)}
                          </span>
                          <span className="font-dm text-xs text-on-surface-variant">
                            Updated {formatDate(application.updated_at)}
                          </span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon="work_off">
                  No applications yet. Your applications will appear here.
                </EmptyState>
              )}
            </div>
          </section>

          <section className="order-3 flex scroll-mt-24 flex-col rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-4 shadow-brutal sm:p-6 lg:col-span-2">
            <SectionHeading
              icon="event_upcoming"
              detail={
                !loading && stats
                  ? `${stats.upcomingFollowUps.length} upcoming`
                  : undefined
              }
              action={
                <Link
                  to="/applications?filter=upcoming-followups"
                  className="inline-flex items-center gap-1 rounded-lg border-2 border-on-surface bg-surface-container-lowest px-2.5 py-1.5 font-space text-xs font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-primary-fixed"
                >
                  See all
                  <span
                    className="material-symbols-outlined text-base"
                    aria-hidden="true"
                  >
                    arrow_forward
                  </span>
                </Link>
              }
            >
              Upcoming Follow-ups
            </SectionHeading>
            <div className="mt-5">
              {loading ? (
                <div
                  className="space-y-3"
                  aria-label="Loading upcoming follow-ups"
                >
                  {[0, 1].map((item) => (
                    <div
                      key={item}
                      className="h-20 animate-pulse rounded-xl bg-surface-container-low"
                    />
                  ))}
                </div>
              ) : stats?.upcomingFollowUps.length ? (
                <ul className="space-y-3">
                  {stats.upcomingFollowUps.slice(0, 5).map((followUp) => (
                    <li key={followUp.id}>
                      <Link
                        to={`/applications/${followUp.id}`}
                        className="block rounded-xl border-2 border-on-surface bg-surface-container-low p-3 transition-colors hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:ring-offset-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2 font-dm text-xs font-bold text-primary">
                            <span className="material-symbols-outlined text-base">
                              calendar_month
                            </span>
                            <span className="truncate tabular-nums">
                              {formatDate(followUp.follow_up_on)}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 font-dm text-[11px] font-bold ${STATUS_STYLES[followUp.status] || "bg-surface-container-high text-on-surface-variant"}`}
                          >
                            {formatStatus(followUp.status)}
                          </span>
                        </div>
                        <p
                          className="mt-2 truncate font-space text-sm font-bold text-on-surface"
                          title={`${followUp.role} · ${followUp.company}`}
                        >
                          {followUp.role}
                          <span className="font-dm font-normal text-on-surface-variant">
                            {" "}
                            · {followUp.company}
                          </span>
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon="event_available">
                  No follow-ups due in the next 7 days.
                </EmptyState>
              )}
            </div>
          </section>

          <section className="order-2 flex max-h-[34rem] min-h-0 flex-col rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-4 shadow-brutal sm:p-6">
            <SectionHeading icon="history">Recent Activity</SectionHeading>
            <div className="mt-5 flex min-h-0 flex-1 flex-col">
              {loading ? (
                <div className="space-y-3" aria-label="Loading recent activity">
                  {[0, 1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-14 animate-pulse rounded-xl bg-surface-container-low"
                    />
                  ))}
                </div>
              ) : stats?.recentActivity.length ? (
                <>
                  <ul
                    aria-label="Recent activity in the past 24 hours"
                    tabIndex={0}
                    className="min-h-0 flex-1 divide-y-2 divide-surface-container overflow-y-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
                  >
                    {stats.recentActivity.map((activity) => {
                      const activityContent = (
                        <>
                          <span className="material-symbols-outlined mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-on-primary-fixed-variant sm:mt-0">
                            {activity.from_status ? "sync_alt" : "add_circle"}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-dm text-sm text-on-surface">
                              <span className="font-bold">
                                {activity.company}
                              </span>
                              <span className="text-on-surface-variant">
                                {" "}
                                · {activity.role}
                              </span>
                            </p>
                            <p className="mt-1 font-dm text-xs text-on-surface-variant">
                              {activity.from_status
                                ? `${formatStatus(activity.from_status)} → ${formatStatus(activity.to_status)}`
                                : `Added as ${formatStatus(activity.to_status)}`}
                            </p>
                          </div>
                          <time className="shrink-0 pt-0.5 font-dm text-xs text-on-surface-variant sm:pt-0">
                            {formatDate(activity.changed_at)}
                          </time>
                        </>
                      );

                      return (
                        <li key={activity.id}>
                          <div className="flex items-start gap-3 py-4 sm:items-center">
                            {activityContent}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {stats.recentActivity.length > 5 && (
                    <p className="mt-2 flex shrink-0 items-center justify-center gap-1 rounded-lg bg-surface-container-low py-1.5 font-dm text-xs font-semibold text-on-surface-variant">
                      Scroll to see all {stats.recentActivity.length} activities
                      <span
                        className="material-symbols-outlined text-base"
                        aria-hidden="true"
                      >
                        unfold_more
                      </span>
                    </p>
                  )}
                </>
              ) : (
                <EmptyState icon="history_toggle_off">
                  No activity to show yet. Updates to your applications will
                  appear here.
                </EmptyState>
              )}
            </div>
          </section>
        </div>
        <RecommendationsPreview />
      </div>

      {isAddApplicationOpen && (
        <AddApplicationModal
          onClose={() => setIsAddApplicationOpen(false)}
          onCreated={handleApplicationCreated}
        />
      )}
    </main>
  );
}
