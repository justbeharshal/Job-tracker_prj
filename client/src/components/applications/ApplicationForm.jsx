import React, { useState } from 'react';
import {
  getNextCalendarDate,
  getTodayCalendarDate,
  validateApplicationDates,
} from '../../utils/applicationDateValidation';

const STATUSES = [
  { value: 'WISHLIST', label: 'Wishlist' },
  { value: 'APPLIED', label: 'Applied' },
  { value: 'INTERVIEW', label: 'Interview' },
  { value: 'OFFER', label: 'Offer' },
  { value: 'REJECTED', label: 'Rejected' },
];

const INITIAL_VALUES = {
  company: '',
  role: '',
  location: '',
  jobUrl: '',
  salary: '',
  status: 'WISHLIST',
  appliedOn: '',
  followUpOn: '',
};

function getInitialStatus(initialStatus) {
  return STATUSES.some((status) => status.value === initialStatus)
    ? initialStatus
    : 'WISHLIST';
}

function validate(values) {
  const errors = {};
  const company = values.company.trim();
  const role = values.role.trim();
  const location = values.location.trim();
  const jobUrl = values.jobUrl.trim();
  const salary = values.salary.trim();

  if (!company) errors.company = 'Company name is required.';
  else if (company.length > 150) errors.company = 'Use 150 characters or fewer.';

  if (!role) errors.role = 'Role is required.';
  else if (role.length > 150) errors.role = 'Use 150 characters or fewer.';

  if (location.length > 150) {
    errors.location = 'Use 150 characters or fewer.';
  }

  if (jobUrl.length > 500) {
    errors.jobUrl = 'Use 500 characters or fewer.';
  } else if (jobUrl) {
    try {
      new URL(jobUrl);
    } catch {
      errors.jobUrl = 'Enter a valid URI.';
    }
  }

  if (salary.length > 50) errors.salary = 'Use 50 characters or fewer.';

  if (!STATUSES.some((status) => status.value === values.status)) {
    errors.status = 'Select a valid application status.';
  }

  return { ...errors, ...validateApplicationDates(values) };
}

function Field({ id, label, required, error, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label
        htmlFor={id}
        className="font-dm text-sm font-bold tracking-[0.01em] text-on-surface"
      >
        {label}
        {required ? (
          <span className="ml-1 text-error" aria-hidden="true">
            *
          </span>
        ) : (
          <span className="ml-2 font-normal text-on-surface-variant">
            Optional
          </span>
        )}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="font-dm text-xs text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function ApplicationForm({
  onSubmit,
  onCancel,
  isSubmitting,
  submissionError,
  onClearSubmissionError,
  initialValues = INITIAL_VALUES,
  initialStatus = 'WISHLIST',
  submitLabel = 'Add Application',
  showStatus = true,
}) {
  const [values, setValues] = useState(() => ({
    ...INITIAL_VALUES,
    status: getInitialStatus(initialStatus),
    ...initialValues,
  }));
  const [errors, setErrors] = useState({});
  const today = getTodayCalendarDate();

  function handleChange(event) {
    const { name, value } = event.target;
    const nextValues = { ...values, [name]: value };
    setValues(nextValues);
    setErrors((current) => {
      if (name === 'appliedOn' || name === 'followUpOn') {
        const next = { ...current };
        delete next.appliedOn;
        delete next.followUpOn;
        return { ...next, ...validateApplicationDates(nextValues, today) };
      }
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
    onClearSubmissionError();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await onSubmit({
      company: values.company.trim(),
      role: values.role.trim(),
      location: values.location.trim() || null,
      jobUrl: values.jobUrl.trim() || null,
      salary: values.salary.trim() || null,
      status: values.status,
      appliedOn: values.appliedOn || null,
      followUpOn: values.followUpOn || null,
    });
  }

  const inputClassName = 'input-brutal';

  return (
    <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit}>
      {submissionError && (
        <div
          role="alert"
          className="rounded-xl border-2 border-on-surface bg-error-container px-4 py-3 font-dm text-sm text-on-error-container"
        >
          <span className="material-symbols-outlined mr-1 align-middle text-base">
            error
          </span>
          {submissionError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field
          id="application-company"
          label="Company"
          required
          error={errors.company}
        >
          <input
            id="application-company"
            name="company"
            type="text"
            autoComplete="organization"
            required
            autoFocus
            value={values.company}
            onChange={handleChange}
            aria-invalid={Boolean(errors.company)}
            aria-describedby={errors.company ? 'application-company-error' : undefined}
            className={inputClassName}
          />
        </Field>

        <Field
          id="application-role"
          label="Role"
          required
          error={errors.role}
        >
          <input
            id="application-role"
            name="role"
            type="text"
            required
            value={values.role}
            onChange={handleChange}
            aria-invalid={Boolean(errors.role)}
            aria-describedby={errors.role ? 'application-role-error' : undefined}
            className={inputClassName}
          />
        </Field>

        <Field
          id="application-location"
          label="Location"
          error={errors.location}
        >
          <input
            id="application-location"
            name="location"
            type="text"
            value={values.location}
            onChange={handleChange}
            aria-invalid={Boolean(errors.location)}
            aria-describedby={
              errors.location ? 'application-location-error' : undefined
            }
            className={inputClassName}
          />
        </Field>

        <Field
          id="application-job-url"
          label="Job URL"
          error={errors.jobUrl}
        >
          <input
            id="application-job-url"
            name="jobUrl"
            type="url"
            inputMode="url"
            value={values.jobUrl}
            onChange={handleChange}
            aria-invalid={Boolean(errors.jobUrl)}
            aria-describedby={
              errors.jobUrl ? 'application-job-url-error' : undefined
            }
            className={inputClassName}
          />
        </Field>

        <Field
          id="application-salary"
          label="Salary"
          error={errors.salary}
        >
          <input
            id="application-salary"
            name="salary"
            type="text"
            value={values.salary}
            onChange={handleChange}
            aria-invalid={Boolean(errors.salary)}
            aria-describedby={
              errors.salary ? 'application-salary-error' : undefined
            }
            className={inputClassName}
          />
        </Field>

        {showStatus && (
          <Field
            id="application-status"
            label="Status"
            required
            error={errors.status}
          >
            <select
              id="application-status"
              name="status"
              value={values.status}
              onChange={handleChange}
              aria-invalid={Boolean(errors.status)}
              aria-describedby={
                errors.status ? 'application-status-error' : undefined
              }
              className={inputClassName}
            >
              {STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field
          id="application-applied-on"
          label="Applied on"
          error={errors.appliedOn}
        >
          <input
            id="application-applied-on"
            name="appliedOn"
            type="date"
            max={today}
            value={values.appliedOn}
            onChange={handleChange}
            aria-invalid={Boolean(errors.appliedOn)}
            aria-describedby={
              errors.appliedOn ? 'application-applied-on-error' : undefined
            }
            className={inputClassName}
          />
        </Field>

        <Field
          id="application-follow-up-on"
          label="Follow-up on"
          error={errors.followUpOn}
        >
          <input
            id="application-follow-up-on"
            name="followUpOn"
            type="date"
            min={getNextCalendarDate(values.appliedOn)}
            value={values.followUpOn}
            onChange={handleChange}
            aria-invalid={Boolean(errors.followUpOn)}
            aria-describedby={
              errors.followUpOn
                ? 'application-follow-up-on-error'
                : undefined
            }
            className={inputClassName}
          />
        </Field>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t-2 border-surface-container pt-5 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onCancel}
          className="rounded-2xl border-2 border-on-surface bg-surface-container-lowest px-5 py-3 font-space text-sm font-bold text-on-surface shadow-brutal-sm transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-primary sm:w-auto"
        >
          {isSubmitting ? (
            <>
              <span className="material-symbols-outlined mr-2 align-middle text-lg animate-spin">
                progress_activity
              </span>
              Saving…
            </>
          ) : (
            submitLabel
          )}
        </button>
      </div>
    </form>
  );
}
