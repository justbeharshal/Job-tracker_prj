"use strict";

const { Router } = require("express");
const ctrl = require("../controllers/recommendations");
const auth = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  cvTextBodySchema,
  keywordsBodySchema,
  recommendationsQuerySchema,
} = require("../validators/recommendationValidator");

const router = Router();

// All recommendation routes require authentication
router.use(auth);

/**
 * POST /api/recommendations/cv
 * Upload a CV file (PDF/TXT, multipart) OR submit cvText as JSON body.
 * Multer is applied inside the controller before Joi validation so we can
 * decide which path to validate based on whether a file was received.
 */
router.post("/cv", ctrl.uploadCv);

/**
 * PUT /api/recommendations/keywords
 * Replace the saved keyword list for the authenticated user.
 */
router.put("/keywords", validate(keywordsBodySchema), ctrl.updateKeywords);

/**
 * GET /api/recommendations
 * Return personalised job recommendations based on CV keywords or tracked roles.
 */
router.get(
  "/",
  validate(recommendationsQuerySchema, "query"),
  ctrl.getRecommendations,
);

module.exports = router;
