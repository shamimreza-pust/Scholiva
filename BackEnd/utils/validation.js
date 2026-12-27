import mongoose from "mongoose";

export const isObjectId = (id) =>
  typeof id === "string" && mongoose.Types.ObjectId.isValid(id);

/** Escape user input before using it inside a RegExp (prevents ReDoS / regex injection). */
export const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whitelisted user fields that are safe to expose to any signed-in user. */
export const PUBLIC_USER_FIELDS =
  "name role profilePicture coverPicture bio education location socialLinks";

const SOCIAL_LINK_HOSTS = {
  twitter: ["twitter.com", "x.com"],
  linkedin: ["linkedin.com"],
  github: ["github.com"],
};

/**
 * Validate + normalise a social profile URL. Only https links on the expected
 * network's domain are accepted, so stored links can never be javascript:/data:.
 */
export const normalizeSocialLink = (value, network) => {
  if (value === undefined) return { value: undefined };
  if (typeof value !== "string") return { error: "Invalid social link" };
  const trimmed = value.trim();
  if (!trimmed) return { value: "" };
  if (trimmed.length > 300) return { error: "Social link is too long" };

  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return { error: "Social links must be full URLs starting with https://" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { error: "Social links must use http(s)" };
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const allowed = SOCIAL_LINK_HOSTS[network] || [];
  if (!allowed.includes(host)) {
    return { error: `Enter a valid ${network} profile URL` };
  }
  url.protocol = "https:";
  url.username = "";
  url.password = "";
  url.port = "";
  return { value: url.toString() };
};

/** True only for absolute http(s) URLs with a hostname (no javascript:/data:). */
export const isHttpUrl = (value, maxLength = 500) => {
  if (typeof value !== "string" || !value || value.length > maxLength) return false;
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
};

export const parsePagination = (query = {}, defaultLimit = 10, maxLimit = 50) => {
  const page = Number.parseInt(query.page, 10);
  const limit = Number.parseInt(query.limit, 10);
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safeLimit =
    Number.isFinite(limit) && limit > 0 ? Math.min(limit, maxLimit) : defaultLimit;
  return { page: safePage, limit: safeLimit, skip: (safePage - 1) * safeLimit };
};

export const asNonNegativeNumber = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

/** Validate and normalize a quiz create/update payload. */
export const validateQuizPayload = (body = {}) => {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || title.length > 200) {
    return { error: "Quiz title is required (max 200 characters)" };
  }

  const duration = Number(body.duration);
  if (!Number.isFinite(duration) || duration <= 0 || duration > 86400) {
    return { error: "Duration must be between 1 and 86400 seconds" };
  }

  const negativeMarking =
    body.negativeMarking === undefined || body.negativeMarking === null
      ? 0
      : Number(body.negativeMarking);
  if (!Number.isFinite(negativeMarking) || negativeMarking < 0) {
    return { error: "Negative marking must be a non-negative number" };
  }

  const visibility = body.visibility || "public";
  if (!["public", "protected", "private"].includes(visibility)) {
    return { error: "Invalid visibility value" };
  }

  const { questions } = body;
  if (!Array.isArray(questions) || questions.length === 0) {
    return { error: "At least one question is required" };
  }
  if (questions.length > 100) {
    return { error: "A quiz can contain at most 100 questions" };
  }

  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    if (!q || typeof q.question !== "string" || !q.question.trim()) {
      return { error: `Question ${i + 1} text is required` };
    }
    if (q.question.length > 2000) {
      return { error: `Question ${i + 1} is too long` };
    }
    // Uploaded question banks may omit `type`; infer it from the presence of options.
    const hasOptions =
      Array.isArray(q.options) && q.options.some((opt) => typeof opt === "string" && opt.trim());
    const type = q.type || (hasOptions ? "mcq" : "short");
    if (!["mcq", "short"].includes(type)) {
      return { error: `Question ${i + 1} has an invalid type` };
    }
    if (typeof q.answer !== "string" || !q.answer.trim()) {
      return { error: `Question ${i + 1} needs a correct/model answer` };
    }
    if (q.explanation !== undefined && q.explanation !== null && typeof q.explanation !== "string") {
      return { error: `Question ${i + 1}: explanation must be text` };
    }
    if (typeof q.explanation === "string" && q.explanation.length > 2000) {
      return { error: `Question ${i + 1}: explanation is too long` };
    }
    if (type === "mcq") {
      if (!Array.isArray(q.options) || q.options.length < 2) {
        return { error: `Question ${i + 1} needs at least two options` };
      }
      if (q.options.some((opt) => typeof opt !== "string" || !opt.trim())) {
        return { error: `Question ${i + 1} has an empty option` };
      }
      if (!q.options.some((opt) => opt.trim() === q.answer.trim())) {
        return {
          error: `Question ${i + 1}: the correct answer must be one of the options`,
        };
      }
    }
  }

  return {
    value: {
      title,
      duration,
      negativeMarking,
      visibility,
      questions: questions.map((q) => {
        const hasOptions =
          Array.isArray(q.options) &&
          q.options.some((opt) => typeof opt === "string" && opt.trim());
        const type = q.type || (hasOptions ? "mcq" : "short");
        return {
          question: q.question.trim(),
          type,
          options: type === "short" ? [] : q.options.map((opt) => opt.trim()),
          answer: q.answer.trim(),
          explanation:
            typeof q.explanation === "string" ? q.explanation.trim() : "",
        };
      }),
      classroomId: visibility === "private" ? body.classroomId : null,
    },
  };
};

/** Validate submitted answers against the actual quiz questions. */
export const validateSubmissionPayload = (quiz, body = {}) => {
  const { answers, timeTaken } = body;
  if (!Array.isArray(answers)) {
    return { error: "Answers must be an array" };
  }
  if (answers.length > quiz.questions.length) {
    return { error: "Too many answers submitted" };
  }

  const seen = new Set();
  for (const ans of answers) {
    const index = ans?.questionIndex;
    if (!Number.isInteger(index) || index < 0 || index >= quiz.questions.length) {
      return { error: "Invalid question index in answers" };
    }
    if (seen.has(index)) {
      return { error: "Duplicate answer for the same question" };
    }
    seen.add(index);

    const question = quiz.questions[index];
    if (question.type === "mcq") {
      if (typeof ans.selectedOption !== "string") {
        return { error: `Question ${index + 1} needs a selected option` };
      }
    } else if (typeof ans.shortAnswer !== "string") {
      return { error: `Question ${index + 1} needs a text answer` };
    }
  }

  const seconds = Number(timeTaken);
  return {
    value: {
      answers,
      timeTaken: Number.isFinite(seconds) && seconds >= 0 ? seconds : 0,
    },
  };
};
