import assert from "node:assert/strict";
import { test } from "node:test";
import { toCsv, toJson, toMarkdown } from "../lib/export.ts";

const workspace = (title) => ({
  pitch: "",
  prd: null,
  sprintWeeks: 2,
  teamSize: 3,
  evals: [],
  tasks: [
    {
      id: "T-1",
      title,
      userStory: "As a user, I want this",
      acceptanceCriteria: ["Works"],
      priority: "P0",
      storyPoints: 3,
      status: "in_progress",
      dependencies: [],
    },
  ],
});

test("CSV cells that look like formulas are neutralised", () => {
  assert.match(toCsv(workspace("=1+1")), /T-1,'=1\+1,/);
});

test("CSV quotes commas and double quotes", () => {
  assert.ok(toCsv(workspace('Say "hi", then stop')).includes('"Say ""hi"", then stop"'));
});

test("JSON export keeps the sprint settings and tickets", () => {
  const data = JSON.parse(toJson(workspace("Login")));
  assert.equal(data.sprint.teamSize, 3);
  assert.equal(data.sprint.tasks[0].title, "Login");
});

test("Markdown export works without a PRD", () => {
  const markdown = toMarkdown(workspace("Login"));
  assert.match(markdown, /# Untitled PRD/);
  assert.match(markdown, /### T-1: Login/);
  assert.match(markdown, /Pass rate: not run/);
});
