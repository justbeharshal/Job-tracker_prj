"use strict";

const multer = require("multer");
const { sendSuccess, sendError } = require("../utils/response");
const recommendationService = require("../services/recommendationService");
const cvParserService = require("../services/cvParserService");

// ── Multer: in-memory storage, 3 MB limit ─────────────────────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
}).single("cv");

function runUpload(req, res) {
  return new Promise((resolve, reject) => {
    upload(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          const e = new Error("File exceeds 3 MB limit");
          e.statusCode = 400;
          return reject(e);
        }
        const e = new Error(err.message);
        e.statusCode = 400;
        return reject(e);
      }
      if (err) return reject(err);
      resolve();
    });
  });
}

// ── POST /api/recommendations/cv ─────────────────────────────────────────────
async function uploadCv(req, res, next) {
  try {
    await runUpload(req, res);

    let rawText;
    let fileName = null;

    if (req.file) {
      rawText = await cvParserService.extractTextFromFile(req.file);
      fileName = req.file.originalname;
    } else if (req.body && req.body.cvText) {
      // Plain-text body path (validated by validate(cvTextBodySchema) middleware)
      rawText = req.body.cvText;
    } else {
      return sendError(
        res,
        "Provide a CV file (PDF or TXT) or cvText in the request body",
        400,
      );
    }

    const keywords = cvParserService.extractKeywordsFromText(rawText);

    if (keywords.length === 0) {
      return sendError(
        res,
        "No recognisable skills or role titles found in the CV. Please check the content and try again.",
        422,
      );
    }

    await recommendationService.saveCvProfile(req.user.id, {
      fileName,
      keywords,
    });
    return sendSuccess(res, { fileName, keywords });
  } catch (err) {
    if (err.statusCode) return sendError(res, err.message, err.statusCode);
    return next(err);
  }
}

// ── PUT /api/recommendations/keywords ────────────────────────────────────────
async function updateKeywords(req, res, next) {
  try {
    const { keywords } = req.body;

    // Preserve existing fileName from the saved profile (if any)
    const existing = await recommendationService.getCvProfile(req.user.id);
    const fileName = existing ? existing.fileName : null;

    await recommendationService.saveCvProfile(req.user.id, {
      fileName,
      keywords,
    });
    return sendSuccess(res, { fileName, keywords });
  } catch (err) {
    return next(err);
  }
}

// ── GET /api/recommendations ──────────────────────────────────────────────────
async function getRecommendations(req, res, next) {
  try {
    const { keywords, otherCompaniesOnly, limit } = req.query;
    const result = await recommendationService.getRecommendations(req.user.id, {
      keywords,
      otherCompaniesOnly,
      limit,
    });
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

module.exports = { uploadCv, updateKeywords, getRecommendations };
