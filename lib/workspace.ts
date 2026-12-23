"use client";

import { useCallback, useEffect, useState } from "react";
import type { EvalCase, SprintTask, Workspace } from "./schemas";

// Earlier versions saved work here. It is deleted on load.
const LEGACY_STORAGE_KEY = "prd-to-sprint:v1";

export const EMPTY_WORKSPACE: Workspace = {
  pitch: "",
  prd: null,
  sprintWeeks: 2,
  teamSize: 3,
  tasks: [],
  evals: [],
};

export type Update = (change: (ws: Workspace) => Partial<Workspace>) => void;

/** Work lives in memory only, so every page load starts empty and visitors never see earlier work. */
export function useWorkspace() {
  const [ws, setWs] = useState<Workspace>(EMPTY_WORKSPACE);

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Storage is blocked, so there is nothing to clean up.
    }
  }, []);

  const update: Update = useCallback((change) => setWs((prev) => ({ ...prev, ...change(prev) })), []);

  return { ws, update };
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error ?? `The server returned an error (HTTP ${response.status}). Please try again.`);
  }
  return data as T;
}

export const errorText = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");

/** Next free id such as T-4 or E-9. */
export function nextId(prefix: string, items: { id: string }[]) {
  const used = items.map((item) => Number(item.id.replace(`${prefix}-`, "")) || 0);
  return `${prefix}-${Math.max(0, ...used) + 1}`;
}

export function getStats(tasks: SprintTask[], evals: EvalCase[]) {
  const sum = (list: SprintTask[]) => list.reduce((total, task) => total + task.storyPoints, 0);
  const p0Ids = new Set(tasks.filter((task) => task.priority === "P0").map((task) => task.id));
  const p0Evals = evals.filter((item) => p0Ids.has(item.taskId));
  const judged = evals.filter((item) => item.status !== "pending").length;
  const passed = evals.filter((item) => item.status === "pass").length;

  return {
    totalPoints: sum(tasks),
    donePoints: sum(tasks.filter((task) => task.status === "done")),
    priorities: {
      P0: p0Ids.size,
      P1: tasks.filter((task) => task.priority === "P1").length,
      P2: tasks.filter((task) => task.priority === "P2").length,
    },
    totalEvals: evals.length,
    judged,
    passed,
    /** Share of judged cases that passed; null until something has been judged. */
    passRate: judged ? Math.round((passed / judged) * 100) : null,
    failingP0: p0Evals.filter((item) => item.status === "fail"),
    readyToShip: p0Evals.length > 0 && p0Evals.every((item) => item.status === "pass"),
  };
}
