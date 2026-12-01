function isValidCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function getTodayCalendarDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return `${values.year}-${values.month}-${values.day}`;
}

export function getNextCalendarDate(value) {
  if (!isValidCalendarDate(value)) return undefined;

  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function validateApplicationDates(values, today = getTodayCalendarDate()) {
  const errors = {};
  const appliedOn = values.appliedOn || '';
  const followUpOn = values.followUpOn || '';

  if (appliedOn && !isValidCalendarDate(appliedOn)) {
    errors.appliedOn = 'Enter a valid date in YYYY-MM-DD format.';
  } else if (appliedOn > today) {
    errors.appliedOn = 'Applied date cannot be in the future.';
  }

  if (followUpOn && !isValidCalendarDate(followUpOn)) {
    errors.followUpOn = 'Enter a valid date in YYYY-MM-DD format.';
  } else if (
    followUpOn &&
    (!isValidCalendarDate(appliedOn) || followUpOn <= appliedOn)
  ) {
    errors.followUpOn = 'Follow-up date must be after the applied date.';
  }

  return errors;
}
