import assert from "node:assert/strict";
import test from "node:test";
import { isQuizOwner, stripAnswers } from "../utils/access.js";
import { conversationKey } from "../models/Conversation.js";

test("stripAnswers removes answer keys, explanations and other students' data", () => {
  const quiz = {
    _id: "quiz1",
    title: "Quiz",
    results: [{ studentId: "s1", score: 10 }],
    attempts: [{ studentId: "s2", startedAt: new Date() }],
    questions: [
      { question: "Q1", options: ["A", "B"], answer: "A", explanation: "Because A" },
      { question: "Q2", options: [], answer: "Model", explanation: "" },
    ],
  };
  const safe = stripAnswers(quiz);
  assert.equal("results" in safe, false);
  assert.equal("attempts" in safe, false);
  for (const question of safe.questions) {
    assert.equal("answer" in question, false);
    assert.equal("explanation" in question, false);
  }
  assert.equal(safe.questions[0].question, "Q1");
  assert.equal(quiz.questions[0].answer, "A", "input must not be mutated");
});

test("isQuizOwner works with both raw ids and populated teacher docs", () => {
  const teacherId = "507f1f77bcf86cd799439011";
  assert.equal(isQuizOwner({ id: teacherId }, { teacher: teacherId }), true);
  assert.equal(
    isQuizOwner({ id: teacherId }, { teacher: { _id: teacherId, name: "Ms. A" } }),
    true,
  );
  assert.equal(
    isQuizOwner({ id: "507f1f77bcf86cd799439012" }, { teacher: { _id: teacherId, name: "Ms. A" } }),
    false,
  );
  assert.equal(isQuizOwner(null, { teacher: teacherId }), false);
});

test("conversationKey is order independent", () => {
  assert.equal(conversationKey("b", "a"), "a:b");
  assert.equal(conversationKey("a", "b"), "a:b");
});
