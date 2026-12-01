const Joi = require('joi');
const { getCalendarDate } = require('../utils/calendarDate');

const VALID_STATUSES = ['WISHLIST', 'APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED'];

const VALID_SORTS = [
  'updated_at_desc',
  'applied_on_desc',
  'applied_on_asc',
  'company_asc',
];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isRealCalendarDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const dateField = ({ cannotBeFuture = false } = {}) =>
  Joi.string()
    .trim()
    .custom((value, helpers) => {
      if (!DATE_PATTERN.test(value) || !isRealCalendarDate(value)) {
        return helpers.message('Date must be a valid calendar date in YYYY-MM-DD format');
      }
      if (cannotBeFuture && value > getCalendarDate()) {
        return helpers.message('Applied date cannot be in the future.');
      }
      return value;
    })
    .allow('', null)
    .optional();

const applicationFields = {
  company:    Joi.string().trim().min(1).max(150).required().messages({
    'any.required': 'Company name is required',
  }),
  role:       Joi.string().trim().min(1).max(150).required().messages({
    'any.required': 'Role is required',
  }),
  location:   Joi.string().trim().max(150).allow('', null).optional(),
  jobUrl:     Joi.string().trim().uri().max(500).allow('', null).optional().messages({
    'string.uri': 'Job URL must be a valid URL',
  }),
  salary:     Joi.string().trim().max(50).allow('', null).optional(),
  appliedOn:  dateField({ cannotBeFuture: true }),
  followUpOn: dateField(),
};

function withDateRelationship(schema) {
  return schema.custom((values, helpers) => {
    const appliedOn = values.appliedOn || '';
    const followUpOn = values.followUpOn || '';
    if (
      followUpOn &&
      (!DATE_PATTERN.test(appliedOn) ||
        !isRealCalendarDate(appliedOn) ||
        followUpOn <= appliedOn)
    ) {
      return helpers.message('Follow-up date must be after the applied date.');
    }
    return values;
  });
}

const applicationCreateSchema = withDateRelationship(Joi.object({
  ...applicationFields,
  status: Joi.string().valid(...VALID_STATUSES).default('WISHLIST'),
}));

const applicationUpdateSchema = withDateRelationship(Joi.object({
  ...applicationFields,
  status: Joi.string().valid(...VALID_STATUSES).optional(),
}));

// ── Status-only patch ─────────────────────────────────────────────────────────
const statusPatchSchema = Joi.object({
  status: Joi.string().valid(...VALID_STATUSES).required().messages({
    'any.only': `Status must be one of: ${VALID_STATUSES.join(', ')}`,
    'any.required': 'Status is required',
  }),
});

// ── Note body ─────────────────────────────────────────────────────────────────
const noteBodySchema = Joi.object({
  content: Joi.string().trim().min(1).max(5000).required().messages({
    'any.required': 'Note content is required',
    'string.min':   'Note content cannot be empty',
  }),
});

// ── List query params ─────────────────────────────────────────────────────────
const listQuerySchema = Joi.object({
  status: Joi.string().valid(...VALID_STATUSES).optional(),
  q:      Joi.string().trim().max(200).optional(),
  filter: Joi.string().valid('upcoming-followups').optional(),
  page:   Joi.number().integer().min(1).default(1),
  limit:  Joi.number().integer().min(1).max(100).default(10),
  sort:   Joi.string().valid(...VALID_SORTS).default('updated_at_desc'),
});

module.exports = {
  applicationCreateSchema,
  applicationUpdateSchema,
  statusPatchSchema,
  noteBodySchema,
  listQuerySchema,
};
