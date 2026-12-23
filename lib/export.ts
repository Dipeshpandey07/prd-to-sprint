import type { Workspace } from "./schemas";
import { getStats } from "./workspace";

export const STATUS_LABELS = {
  backlog: "Backlog",
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  pending: "Pending",
  pass: "Pass",
  fail: "Fail",
  needs_review: "Needs review",
} as const;

const bullets = (items: string[]) => items.filter((item) => item.trim()).map((item) => `- ${item}`).join("\n") || "- None";

export function toMarkdown({ prd, tasks, evals }: Workspace) {
  const stats = getStats(tasks, evals);
  const out: string[] = [`# ${prd?.title || "Untitled PRD"}`];

  if (prd) {
    out.push(
      `_Last updated: ${prd.updatedAt}_`,
      `## Problem\n\n${prd.problemStatement}`,
      `## Target user\n\n${prd.targetUser}`,
      `## Goals\n\n${bullets(prd.goals)}`,
      `## In scope\n\n${bullets(prd.inScope)}`,
      `## Out of scope\n\n${bullets(prd.outOfScope)}`,
      `## Risks\n\n${bullets(prd.risks)}`,
    );
  }

  out.push(`## Sprint backlog\n\n${tasks.length} tickets, ${stats.donePoints} of ${stats.totalPoints} points done.`);
  for (const task of tasks) {
    out.push(
      `### ${task.id}: ${task.title}\n\n` +
        `**${task.priority}** | ${task.storyPoints} pts | ${STATUS_LABELS[task.status]} | Depends on: ${task.dependencies.join(", ") || "none"}\n\n` +
        `${task.userStory}\n\n` +
        task.acceptanceCriteria.filter((item) => item.trim()).map((item) => `- [ ] ${item}`).join("\n"),
    );
  }

  out.push(
    `## Eval report\n\nPass rate: ${stats.passRate === null ? "not run" : `${stats.passRate}%`} ` +
      `(${stats.passed} of ${stats.judged} judged, ${stats.totalEvals} total). Failing P0 cases: ${stats.failingP0.length}.`,
  );
  for (const item of evals) {
    out.push(
      `### ${item.id} (${item.taskId || "no ticket"}): ${item.category}\n\n` +
        `**${STATUS_LABELS[item.status]}** | Score: ${item.score ?? "-"}/5\n\n` +
        `- Input: ${item.inputPrompt}\n- Expected: ${item.expectedCriteria}\n- Actual: ${item.actualOutput || "-"}\n- Notes: ${item.notes || "-"}`,
    );
  }
  return out.join("\n\n") + "\n";
}

export function toJson({ prd, sprintWeeks, teamSize, tasks, evals }: Workspace) {
  const { passRate, judged, passed, totalEvals, failingP0 } = getStats(tasks, evals);
  return JSON.stringify(
    {
      prd,
      sprint: { sprintWeeks, teamSize, tasks },
      evals: { passRate, judged, passed, total: totalEvals, failingP0: failingP0.map((item) => item.id), cases: evals },
    },
    null,
    2,
  );
}

function csvCell(value: string | number) {
  let cell = String(value);
  // A leading = + - @ would run as a formula in Excel or Sheets.
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  return /[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
}

export function toCsv({ tasks }: Workspace) {
  const rows: (string | number)[][] = [
    ["id", "title", "userStory", "acceptanceCriteria", "priority", "storyPoints", "status", "dependencies"],
    ...tasks.map((task) => [
      task.id,
      task.title,
      task.userStory,
      task.acceptanceCriteria.join("\n"),
      task.priority,
      task.storyPoints,
      task.status,
      task.dependencies.join(" "),
    ]),
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
