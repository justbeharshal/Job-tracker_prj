"use strict";

const Joi = require("joi");

// ── CV upload: paste plain text ───────────────────────────────────────────────
const cvTextBodySchema = Joi.object({
  cvText: Joi.string().trim().min(20).max(50000).required().messages({
    "any.required": "cvText is required",
    "string.min": "CV text must be at least 20 characters",
    "string.max": "CV text must not exceed 50 000 characters",
  }),
});

// ── Keyword override / edit ───────────────────────────────────────────────────
const keywordsBodySchema = Joi.object({
  keywords: Joi.array()
    .items(Joi.string().trim().min(1).max(60))
    .min(1)
    .max(20)
    .required()
    .messages({
      "any.required": "keywords array is required",
      "array.min": "Provide at least one keyword",
      "array.max": "You may store at most 20 keywords",
    }),
});

// ── GET /recommendations query params ─────────────────────────────────────────
const recommendationsQuerySchema = Joi.object({
  keywords: Joi.string().trim().max(300).allow("").optional(),
  otherCompaniesOnly: Joi.boolean().default(true),
  limit: Joi.number().integer().min(1).max(30).default(12),
});

module.exports = {
  cvTextBodySchema,
  keywordsBodySchema,
  recommendationsQuerySchema,
};
