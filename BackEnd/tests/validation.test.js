import assert from "node:assert/strict";
import test from "node:test";
import {
  escapeRegex,
  isHttpUrl,
  isObjectId,
  normalizeSocialLink,
  parsePagination,
  validateQuizPayload,
  validateSubmissionPayload,
} from "../utils/validation.js";

test("validateQuizPayload infers types and keeps explanations", () => {
  const { value, error } = validateQuizPayload({
    title: "  Biology 101  ",
    duration: 600,
    questions: [
      { question: "Q1", options: ["A", "B"], answer: "B", explanation: "Because B" },
      { question: "Q2", answer: "Model answer" },
    ],
  });
  assert.equal(error, undefined);
  assert.equal(value.title, "Biology 101");
  assert.equal(value.questions[0].type, "mcq");
  assert.equal(value.questions[0].explanation, "Because B");
  assert.equal(value.questions[1].type, "short");
  assert.equal(value.questions[1].explanation, "");
  assert.equal(value.classroomId, null);
});

test("validateQuizPayload enforces limits and answer integrity", () => {
  assert.match(
    validateQuizPayload({ title: "", duration: 10, questions: [] }).error,
    /title/i,
  );
  assert.match(
    validateQuizPayload({
      title: "T",
      duration: 10,
      questions: [{ question: "Q", options: ["A", "B"], answer: "C" }],
    }).error,
    /correct answer/i,
  );
  assert.match(
    validateQuizPayload({
      title: "T",
      duration: 10,
      questions: [{ question: "Q", options: ["A", "B"], answer: "A", explanation: "x".repeat(2001) }],
    }).error,
    /explanation is too long/i,
  );
  const hundredAndOne = Array.from({ length: 101 }, () => ({
    question: "Q",
    answer: "A",
    options: ["A", "B"],
  }));
  assert.match(
    validateQuizPayload({ title: "T", duration: 10, questions: hundredAndOne }).error,
    /at most 100/,
  );
});

test("validateQuizPayload only keeps classroomId for private quizzes", () => {
  const classroomId = "507f1f77bcf86cd799439011";
  const publicQuiz = validateQuizPayload({
    title: "T",
    duration: 10,
    visibility: "public",
    classroomId,
    questions: [{ question: "Q", answer: "A" }],
  });
  assert.equal(publicQuiz.value.classroomId, null);
  const privateQuiz = validateQuizPayload({
    title: "T",
    duration: 10,
    visibility: "private",
    classroomId,
    questions: [{ question: "Q", answer: "A" }],
  });
  assert.equal(privateQuiz.value.classroomId, classroomId);
});

test("validateSubmissionPayload rejects out-of-range or duplicate answers", () => {
  const quiz = {
    questions: [
      { type: "mcq" },
      { type: "short" },
    ],
  };
  assert.match(
    validateSubmissionPayload(quiz, { answers: [{ questionIndex: 5, selectedOption: "A" }] }).error,
    /Invalid question index/,
  );
  assert.match(
    validateSubmissionPayload(quiz, {
      answers: [
        { questionIndex: 0, selectedOption: "A" },
        { questionIndex: 0, selectedOption: "B" },
      ],
    }).error,
    /Duplicate answer/,
  );
  const ok = validateSubmissionPayload(quiz, {
    answers: [{ questionIndex: 1, shortAnswer: "text" }],
    timeTaken: 12,
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.value.timeTaken, 12);
});

test("normalizeSocialLink only accepts https links on the expected network", () => {
  assert.equal(normalizeSocialLink("https://x.com/alice", "twitter").value, "https://x.com/alice");
  assert.equal(
    normalizeSocialLink("http://www.linkedin.com/in/alice", "linkedin").value,
    "https://www.linkedin.com/in/alice",
  );
  assert.equal(normalizeSocialLink("", "github").value, "");
  assert.ok(normalizeSocialLink("javascript:alert(1)", "twitter").error);
  assert.ok(normalizeSocialLink("data:text/html,<script>", "github").error);
  assert.ok(normalizeSocialLink("https://evil.example/alice", "linkedin").error);
  assert.ok(normalizeSocialLink("https://github.com.evil.example/x", "github").error);
  assert.ok(normalizeSocialLink("not a url", "twitter").error);
});

test("isHttpUrl rejects script and inline schemes", () => {
  assert.equal(isHttpUrl("https://example.com/a.png"), true);
  assert.equal(isHttpUrl("http://example.com"), true);
  assert.equal(isHttpUrl("javascript:alert(1)"), false);
  assert.equal(isHttpUrl("data:image/png;base64,AAAA"), false);
  assert.equal(isHttpUrl("https://user:pass@example.com"), false);
  assert.equal(isHttpUrl("/relative/path"), false);
  assert.equal(isHttpUrl(123), false);
});

test("escapeRegex neutralises regex metacharacters", () => {
  const escaped = escapeRegex("a+b(c)?.*$");
  assert.equal(new RegExp(escaped).test("a+b(c)?.*$"), true);
  assert.equal(new RegExp(escaped).test("aabcc"), false);
});

test("parsePagination clamps unsafe input", () => {
  assert.deepEqual(parsePagination({ page: "-1", limit: "9999" }), {
    page: 1,
    limit: 50,
    skip: 0,
  });
  assert.deepEqual(parsePagination({ page: "3", limit: "10" }, 10, 50), {
    page: 3,
    limit: 10,
    skip: 20,
  });
});

test("isObjectId validates 24-hex ids only", () => {
  assert.equal(isObjectId("507f1f77bcf86cd799439011"), true);
  assert.equal(isObjectId("not-an-id"), false);
  assert.equal(isObjectId({ $ne: null }), false);
});
