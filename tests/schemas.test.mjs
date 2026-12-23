import assert from "node:assert/strict";
import { test } from "node:test";
import { JudgeAiSchema, MAX_PITCH, PrdRequestSchema, StoryPointsSchema } from "../lib/schemas.ts";

const valid = (schema, value) => schema.safeParse(value).success;

test("pitch must be between 20 and the maximum number of characters", () => {
  assert.equal(valid(PrdRequestSchema, { pitch: "too short" }), false);
  assert.equal(valid(PrdRequestSchema, { pitch: "a".repeat(20) }), true);
  assert.equal(valid(PrdRequestSchema, { pitch: "a".repeat(MAX_PITCH + 1) }), false);
});

test("story points allow only 1, 2, 3, 5 and 8", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].filter((points) => valid(StoryPointsSchema, points)), [1, 2, 3, 5, 8]);
});

test("judge scores must be whole numbers from 1 to 5", () => {
  const verdict = (score) => ({ status: "pass", score, notes: "Meets the criteria" });
  assert.equal(valid(JudgeAiSchema, verdict(5)), true);
  assert.equal(valid(JudgeAiSchema, verdict(6)), false);
  assert.equal(valid(JudgeAiSchema, verdict(4.5)), false);
});
