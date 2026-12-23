import assert from "node:assert/strict";
import { test } from "node:test";
import { getStats, nextId } from "../lib/workspace.ts";

const task = (id, priority, storyPoints = 3, status = "backlog") => ({ id, priority, storyPoints, status });
const evalCase = (id, taskId, status) => ({ id, taskId, status });

test("adds up total and completed story points", () => {
  const stats = getStats([task("T-1", "P0", 5, "done"), task("T-2", "P1", 3)], []);
  assert.equal(stats.totalPoints, 8);
  assert.equal(stats.donePoints, 5);
});

test("pass rate ignores pending cases", () => {
  const evals = [evalCase("E-1", "T-1", "pass"), evalCase("E-2", "T-1", "fail"), evalCase("E-3", "T-1", "pending")];
  assert.equal(getStats([task("T-1", "P1")], evals).passRate, 50);
});

test("pass rate is null until a case is judged", () => {
  assert.equal(getStats([], [evalCase("E-1", "T-1", "pending")]).passRate, null);
});

test("one failing P0 case blocks shipping", () => {
  const evals = [evalCase("E-1", "T-1", "pass"), evalCase("E-2", "T-1", "fail")];
  const stats = getStats([task("T-1", "P0")], evals);
  assert.equal(stats.readyToShip, false);
  assert.deepEqual(stats.failingP0.map((item) => item.id), ["E-2"]);
});

test("a failing P1 case does not block shipping", () => {
  const evals = [evalCase("E-1", "T-1", "pass"), evalCase("E-2", "T-2", "fail")];
  assert.equal(getStats([task("T-1", "P0"), task("T-2", "P1")], evals).readyToShip, true);
});

test("is not ready to ship without any P0 cases", () => {
  assert.equal(getStats([task("T-1", "P0")], []).readyToShip, false);
});

test("next id follows the highest existing id", () => {
  assert.equal(nextId("T", []), "T-1");
  assert.equal(nextId("T", [{ id: "T-2" }, { id: "T-7" }]), "T-8");
});
