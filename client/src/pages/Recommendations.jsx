import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  getRecommendations,
  uploadCvFile,
  submitCvText,
  updateKeywords,
} from "../api/recommendations";
import { createApplication } from "../api/applications";

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(value) {
  if (!value) return null;
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

function isValidUrl(str) {
  if (!str) return false;
  try {
    new URL(str);
    return true;
  } catch {
    return false;
  }
}

const SOURCE_STYLES = {
  remotive: "bg-info-container text-on-info-container",
  arbeitnow: "bg-warning-container text-on-warning-container",
  adzuna: "bg-secondary-fixed text-on-secondary-fixed-variant",
  curated: "bg-surface-container-high text-on-surface-variant",
};

function SourceBadge({ source }) {
  const cls = SOURCE_STYLES[source] || SOURCE_STYLES.curated;
  return (
    <span
      className={`inline-flex items-center rounded-full border border-on-surface px-2 py-0.5 font-dm text-[10px] font-bold uppercase tracking-widest ${cls}`}
    >
      {source}
    </span>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="rounded-2xl border-2 border-on-surface bg-surface-container-lowest shadow-brutal p-5 animate-pulse space-y-3">
      <div className="h-3 w-16 rounded-full bg-surface-container-high" />
      <div className="h-5 w-3/4 rounded-lg bg-surface-container-high" />
      <div className="h-3 w-1/2 rounded-lg bg-surface-container-high" />
      <div className="h-3 w-2/5 rounded-lg bg-surface-container-high" />
      <div className="mt-4 flex gap-2">
        <div className="h-9 flex-1 rounded-xl bg-surface-container-high" />
        <div className="h-9 flex-1 rounded-xl bg-surface-container-high" />
      </div>
    </div>
  );
}

// ── Job Card ──────────────────────────────────────────────────────────────────

function JobCard({ job }) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null);
  const [saveError, setSaveError] = useState("");

  async function handleSave() {
    setSaving(true);
    setSaveError("");
    try {
      const payload = {
        company: job.company.slice(0, 150),
        role: job.role.slice(0, 150),
        location: job.location ? job.location.slice(0, 150) : null,
        salary: job.salary ? job.salary.slice(0, 50) : null,
        jobUrl: isValidUrl(job.jobUrl) ? job.jobUrl.slice(0, 500) : null,
        status: "WISHLIST",
      };
      const { application } = await createApplication(payload);
      setSaved({ id: application.id });
    } catch (err) {
      setSaveError(err.response?.data?.message || "Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="flex flex-col rounded-2xl border-2 border-on-surface bg-surface-container-lowest shadow-brutal transition-transform hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#111111]">
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex items-center justify-between gap-2">
          <SourceBadge source={job.source} />
          {job.postedAt && (
            <span className="font-dm text-[11px] text-on-surface-variant">
              {formatDate(job.postedAt)}
            </span>
          )}
        </div>

        <h3 className="font-space font-bold text-[17px] leading-[22px] tracking-tight text-on-surface">
          {job.role}
        </h3>

        <p className="font-dm text-sm font-semibold text-on-surface-variant">
          {job.company}
        </p>

        {job.location && (
          <div className="flex items-center gap-1 text-on-surface-variant">
            <span className="material-symbols-outlined text-[15px]">
              location_on
            </span>
            <span className="font-dm text-xs">{job.location}</span>
          </div>
        )}

        {job.salary && (
          <div className="flex items-center gap-1 text-on-surface-variant">
            <span className="material-symbols-outlined text-[15px]">
              payments
            </span>
            <span className="font-dm text-xs">{job.salary}</span>
          </div>
        )}

        {job.matchedKeywords && job.matchedKeywords.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {job.matchedKeywords.slice(0, 4).map((kw) => (
              <span
                key={kw}
                className="rounded-full bg-primary-fixed px-2 py-0.5 font-dm text-[10px] font-bold text-on-primary-fixed-variant border border-on-surface"
              >
                {kw}
              </span>
            ))}
            {job.matchedKeywords.length > 4 && (
              <span className="rounded-full bg-surface-container-high px-2 py-0.5 font-dm text-[10px] text-on-surface-variant border border-on-surface">
                +{job.matchedKeywords.length - 4}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="border-t-2 border-on-surface p-4 flex gap-2">
        <a
          href={job.jobUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-on-surface bg-primary-container px-3 py-2.5 font-dm text-xs font-bold text-white shadow-brutal-sm transition-all hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px]"
        >
          <span className="material-symbols-outlined text-[14px]">
            open_in_new
          </span>
          Apply Now
        </a>

        {saved ? (
          <Link
            to={`/applications/${saved.id}`}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-on-surface bg-success-container px-3 py-2.5 font-dm text-xs font-bold text-on-success-container shadow-brutal-sm"
          >
            <span
              className="material-symbols-outlined text-[14px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              check_circle
            </span>
            Saved ✓
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2.5 font-dm text-xs font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-primary-fixed disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[14px]">
              bookmark_add
            </span>
            {saving ? "Saving…" : "Wishlist"}
          </button>
        )}
      </div>

      {saveError && (
        <p className="px-4 pb-3 font-dm text-xs text-error">{saveError}</p>
      )}
    </article>
  );
}

// ── Keyword Chip ──────────────────────────────────────────────────────────────

function KeywordChip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border-2 border-on-surface bg-primary-fixed px-2.5 py-1 font-dm text-xs font-bold text-on-primary-fixed-variant shadow-brutal-sm">
      {label}
      <button
        type="button"
        aria-label={`Remove keyword ${label}`}
        onClick={onRemove}
        className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full hover:bg-on-surface/10"
      >
        <span className="material-symbols-outlined text-[13px]">close</span>
      </button>
    </span>
  );
}

// ── CV & Keywords Section ─────────────────────────────────────────────────────

function CvSection({ savedFileName, savedKeywords, onProfileSaved }) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [showPaste, setShowPaste] = useState(false);
  const [cvText, setCvText] = useState("");
  const fileInputRef = useRef(null);

  // Keyword editing
  const [keywords, setKeywords] = useState(savedKeywords || []);
  const [newKw, setNewKw] = useState("");
  const [savingKw, setSavingKw] = useState(false);
  const [kwError, setKwError] = useState("");

  // Sync when parent provides saved keywords
  useEffect(() => {
    setKeywords(savedKeywords || []);
  }, [savedKeywords]);

  async function processFile(file) {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setUploadError("File exceeds the 3 MB limit.");
      return;
    }
    setUploading(true);
    setUploadError("");
    try {
      const result = await uploadCvFile(file);
      setKeywords(result.keywords);
      onProfileSaved(result);
    } catch (err) {
      setUploadError(
        err.response?.data?.message || "Upload failed. Try again.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleTextSubmit(e) {
    e.preventDefault();
    if (!cvText.trim()) return;
    setUploading(true);
    setUploadError("");
    try {
      const result = await submitCvText(cvText.trim());
      setKeywords(result.keywords);
      setCvText("");
      setShowPaste(false);
      onProfileSaved(result);
    } catch (err) {
      setUploadError(
        err.response?.data?.message || "Could not extract keywords. Try again.",
      );
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    processFile(file);
  }

  async function persistKeywords(updated) {
    if (updated.length === 0) return;
    setSavingKw(true);
    setKwError("");
    try {
      const result = await updateKeywords(updated);
      setKeywords(result.keywords);
      onProfileSaved({ keywords: result.keywords, fileName: savedFileName });
    } catch (err) {
      setKwError(err.response?.data?.message || "Could not save keywords.");
    } finally {
      setSavingKw(false);
    }
  }

  function removeKeyword(kw) {
    const updated = keywords.filter((k) => k !== kw);
    setKeywords(updated);
    if (updated.length > 0) persistKeywords(updated);
  }

  function addKeyword() {
    const trimmed = newKw.trim();
    if (!trimmed || keywords.includes(trimmed) || keywords.length >= 20) return;
    const updated = [...keywords, trimmed];
    setKeywords(updated);
    setNewKw("");
    persistKeywords(updated);
  }

  return (
    <section className="rounded-2xl border-2 border-on-surface bg-surface-container-lowest p-5 shadow-brutal sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <span className="material-symbols-outlined text-primary-container text-xl">
          description
        </span>
        <h2 className="font-space text-base font-bold text-on-surface">
          Your CV & Keywords
        </h2>
        {savedFileName && (
          <span className="ml-auto font-dm text-xs text-on-surface-variant truncate max-w-[180px]">
            {savedFileName}
          </span>
        )}
      </div>

      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload CV file — drag and drop or click"
        onDragEnter={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging
            ? "border-primary-container bg-primary-fixed"
            : "border-outline-variant hover:border-on-surface hover:bg-surface-container-low"
        }`}
      >
        <span className="material-symbols-outlined text-3xl text-on-surface-variant">
          {uploading ? "hourglass_top" : "upload_file"}
        </span>
        <p className="font-dm text-sm font-semibold text-on-surface">
          {uploading
            ? "Extracting keywords…"
            : "Drop your CV here or click to browse"}
        </p>
        <p className="font-dm text-xs text-on-surface-variant">
          PDF or TXT · max 3 MB
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          className="hidden"
          onChange={(e) => processFile(e.target.files[0])}
          disabled={uploading}
        />
      </div>

      {/* Collapsible paste area */}
      <button
        type="button"
        onClick={() => setShowPaste((v) => !v)}
        className="mt-3 flex items-center gap-1 font-dm text-xs font-semibold text-primary hover:underline"
      >
        <span className="material-symbols-outlined text-[15px]">
          {showPaste ? "expand_less" : "expand_more"}
        </span>
        {showPaste ? "Hide text input" : "Or paste CV text"}
      </button>

      {showPaste && (
        <form onSubmit={handleTextSubmit} className="mt-3 space-y-2">
          <textarea
            value={cvText}
            onChange={(e) => setCvText(e.target.value)}
            placeholder="Paste your CV content here…"
            rows={6}
            className="w-full rounded-xl border-2 border-on-surface bg-surface p-3 font-dm text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary-container resize-none"
          />
          <button
            type="submit"
            disabled={uploading || cvText.trim().length < 20}
            className="rounded-xl border-2 border-on-surface bg-primary-container px-4 py-2 font-dm text-xs font-bold text-white shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {uploading ? "Extracting…" : "Extract Keywords"}
          </button>
        </form>
      )}

      {uploadError && (
        <p className="mt-2 font-dm text-xs text-error">{uploadError}</p>
      )}

      {/* Keyword chips */}
      {keywords.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 font-dm text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
            Extracted Keywords
          </p>
          <div className="flex flex-wrap gap-2">
            {keywords.map((kw) => (
              <KeywordChip
                key={kw}
                label={kw}
                onRemove={() => removeKeyword(kw)}
              />
            ))}
          </div>

          {/* Add custom keyword */}
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={newKw}
              onChange={(e) => setNewKw(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addKeyword();
                }
              }}
              placeholder="Add keyword…"
              maxLength={60}
              className="flex-1 rounded-xl border-2 border-on-surface bg-surface px-3 py-1.5 font-dm text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary-container"
            />
            <button
              type="button"
              onClick={addKeyword}
              disabled={savingKw || !newKw.trim() || keywords.length >= 20}
              className="rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-1.5 font-dm text-xs font-bold text-on-surface shadow-brutal-sm hover:bg-primary-fixed disabled:opacity-50"
            >
              {savingKw ? "…" : "Add"}
            </button>
          </div>
          {kwError && (
            <p className="mt-1 font-dm text-xs text-error">{kwError}</p>
          )}
        </div>
      )}
    </section>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function Recommendations() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [otherOnly, setOtherOnly] = useState(true);
  const [activeKw, setActiveKw] = useState(""); // '' = All
  const abortRef = useRef(null);

  // CV profile state (lifted so the section and filter row share it)
  const [savedFileName, setSavedFileName] = useState(null);
  const [savedKeywords, setSavedKeywords] = useState([]);

  const fetchJobs = useCallback(
    async (kwOverride) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError("");

      try {
        const kw = kwOverride !== undefined ? kwOverride : activeKw;
        const params = { otherCompaniesOnly: otherOnly, limit: 24 };
        if (kw) params.keywords = kw;

        const result = await getRecommendations(params, {
          signal: controller.signal,
        });
        setData(result);

        // Sync CV profile state from API response
        if (result.fileName !== undefined) setSavedFileName(result.fileName);
        if (result.keywords?.length > 0) setSavedKeywords(result.keywords);
      } catch (err) {
        if (err.name === "CanceledError" || err.name === "AbortError") return;
        setError(
          err.response?.data?.message ||
            "Could not load recommendations. Try again.",
        );
      } finally {
        setLoading(false);
      }
    },
    [otherOnly, activeKw],
  );

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  function handleKwPill(kw) {
    const next = kw === activeKw ? "" : kw;
    setActiveKw(next);
    fetchJobs(next);
  }

  function handleToggle() {
    setOtherOnly((v) => !v);
    // The useEffect reacts to otherOnly change via fetchJobs dependency
  }

  function handleProfileSaved(profile) {
    if (profile.fileName !== undefined) setSavedFileName(profile.fileName);
    if (profile.keywords) setSavedKeywords(profile.keywords);
    // Re-fetch with updated keywords
    fetchJobs("");
    setActiveKw("");
  }

  const recommendations = data?.recommendations ?? [];
  const displayKeywords = data?.keywords ?? savedKeywords;
  const hasNoContext =
    !loading &&
    !error &&
    data &&
    (data.keywords?.length ?? 0) === 0 &&
    (data.basedOnRoles?.length ?? 0) === 0;

  return (
    <div className="animate-page-in mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* ── Page header ──────────────────────────────────────────── */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary-container text-3xl">
              auto_awesome
            </span>
            <h1 className="font-space text-2xl font-bold tracking-tight text-on-surface sm:text-3xl">
              Recommended Jobs
            </h1>
          </div>
          <p className="mt-1 font-dm text-sm text-on-surface-variant">
            Live openings matched to your CV keywords or tracked roles.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2 shadow-brutal-sm select-none">
            <span className="font-dm text-xs font-bold text-on-surface">
              Other companies only
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={otherOnly}
              onClick={handleToggle}
              className={`relative h-5 w-9 rounded-full border-2 border-on-surface transition-colors ${otherOnly ? "bg-primary-container" : "bg-surface-container-high"}`}
            >
              <span
                className={`absolute top-0.5 h-3 w-3 rounded-full border border-on-surface bg-white transition-transform ${otherOnly ? "translate-x-4" : "translate-x-0.5"}`}
              />
            </button>
          </label>

          <button
            type="button"
            onClick={() => fetchJobs()}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl border-2 border-on-surface bg-surface-container-lowest px-3 py-2 font-dm text-xs font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 hover:bg-primary-fixed disabled:opacity-50"
          >
            <span
              className={`material-symbols-outlined text-[16px] ${loading ? "animate-spin" : ""}`}
            >
              refresh
            </span>
            Refresh
          </button>
        </div>
      </div>

      {/* ── CV & Keywords section ─────────────────────────────────── */}
      <div className="mb-6">
        <CvSection
          savedFileName={savedFileName}
          savedKeywords={savedKeywords}
          onProfileSaved={handleProfileSaved}
        />
      </div>

      {/* ── Keyword filter pills ──────────────────────────────────── */}
      {displayKeywords.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleKwPill("")}
            className={`rounded-full border-2 px-3.5 py-1.5 font-dm text-xs font-bold transition-all hover:-translate-y-0.5 ${
              activeKw === ""
                ? "border-on-surface bg-primary-fixed text-on-primary-fixed-variant shadow-brutal-sm"
                : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-on-surface hover:bg-primary-fixed"
            }`}
          >
            All Keywords
          </button>
          {[...new Set(displayKeywords)].map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => handleKwPill(kw)}
              className={`rounded-full border-2 px-3.5 py-1.5 font-dm text-xs font-bold transition-all hover:-translate-y-0.5 ${
                activeKw === kw
                  ? "border-on-surface bg-primary-fixed text-on-primary-fixed-variant shadow-brutal-sm"
                  : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-on-surface hover:bg-primary-fixed"
              }`}
            >
              {kw}
            </button>
          ))}
        </div>
      )}

      {/* ── Error banner ──────────────────────────────────────────── */}
      {error && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border-2 border-on-surface bg-error-container px-4 py-3 shadow-brutal-sm">
          <div className="flex items-center gap-2 font-dm text-sm text-on-error-container">
            <span className="material-symbols-outlined text-[18px]">error</span>
            {error}
          </div>
          <button
            type="button"
            onClick={() => fetchJobs()}
            className="rounded-lg border-2 border-on-surface bg-surface-container-lowest px-3 py-1.5 font-dm text-xs font-bold shadow-brutal-sm transition-all hover:-translate-y-0.5"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Empty: no CV and no tracked apps ─────────────────────── */}
      {hasNoContext && (
        <div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-outline-variant bg-surface-container-low px-6 py-12 text-center">
          <span className="material-symbols-outlined text-5xl text-outline">
            work_outline
          </span>
          <div>
            <p className="font-space text-base font-bold text-on-surface">
              No context yet
            </p>
            <p className="mt-1 font-dm text-sm text-on-surface-variant">
              Upload your CV above, or add some applications so we can match
              roles for you.
            </p>
          </div>
          <Link
            to="/applications"
            className="rounded-xl border-2 border-on-surface bg-primary-container px-5 py-2.5 font-dm text-sm font-bold text-white shadow-brutal transition-all hover:-translate-y-0.5"
          >
            Go to Applications
          </Link>
        </div>
      )}

      {/* ── Loading skeletons ─────────────────────────────────────── */}
      {loading && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      )}

      {/* ── Results grid ─────────────────────────────────────────── */}
      {!loading && !error && recommendations.length > 0 && (
        <>
          <p className="mb-4 font-dm text-xs text-on-surface-variant">
            {recommendations.length} opening
            {recommendations.length !== 1 ? "s" : ""} found
            {data?.sourcesUsed?.length > 0 &&
              ` · sources: ${data.sourcesUsed.join(", ")}`}
          </p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recommendations.map((job) => (
              <JobCard key={job.externalId} job={job} />
            ))}
          </div>
        </>
      )}

      {/* ── Empty results ─────────────────────────────────────────── */}
      {!loading && !error && !hasNoContext && recommendations.length === 0 && (
        <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-outline-variant bg-surface-container-low px-6 py-10 text-center">
          <span className="material-symbols-outlined text-4xl text-outline">
            search_off
          </span>
          <p className="font-space text-sm font-bold text-on-surface">
            No matches found
          </p>
          <p className="font-dm text-sm text-on-surface-variant">
            Try turning off "Other companies only" or refreshing.
          </p>
        </div>
      )}
    </div>
  );
}
