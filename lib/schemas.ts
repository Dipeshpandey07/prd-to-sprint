import { z } from "zod";

export const PRIORITIES = ["P0", "P1", "P2"] as const;
export const STORY_POINTS = [1, 2, 3, 5, 8] as const;
export const TASK_STATUSES = ["backlog", "todo", "in_progress", "done"] as const;
export const EVAL_CATEGORIES = ["Accuracy", "Format", "Hallucination", "Edge Case"] as const;
export const EVAL_STATUSES = ["pending", "pass", "fail", "needs_review"] as const;
export const MAX_PITCH = 5000;

const text = (max: number) => z.string().trim().min(1).max(max);
const list = z.array(text(1000)).min(1).max(12);

/* ---------- Stored entities ---------- */

export const PrdSchema = z.object({
  title: text(300),
  problemStatement: text(5000),
  targetUser: text(3000),
  goals: list,
  inScope: list,
  outOfScope: list,
  risks: list,
  updatedAt: z.string(),
});
export type Prd = z.infer<typeof PrdSchema>;

export const StoryPointsSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(5),
  z.literal(8),
]);

// Lenient on text so a half-edited ticket still survives a page reload.
export const SprintTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  userStory: z.string(),
  acceptanceCriteria: z.array(z.string()),
  priority: z.enum(PRIORITIES),
  storyPoints: StoryPointsSchema,
  status: z.enum(TASK_STATUSES),
  dependencies: z.array(z.string()),
});
export type SprintTask = z.infer<typeof SprintTaskSchema>;

export const EvalCaseSchema = z.object({
  id: z.string().min(1),
  taskId: z.string(),
  category: z.enum(EVAL_CATEGORIES),
  inputPrompt: z.string(),
  expectedCriteria: z.string(),
  actualOutput: z.string(),
  status: z.enum(EVAL_STATUSES),
  score: z.number().int().min(1).max(5).nullable(), // null until judged
  notes: z.string(),
});
export type EvalCase = z.infer<typeof EvalCaseSchema>;

export const WorkspaceSchema = z.object({
  pitch: z.string(),
  prd: PrdSchema.extend({
    title: z.string(),
    problemStatement: z.string(),
    targetUser: z.string(),
    goals: z.array(z.string()),
    inScope: z.array(z.string()),
    outOfScope: z.array(z.string()),
    risks: z.array(z.string()),
  }).nullable(),
  sprintWeeks: z.union([z.literal(1), z.literal(2)]),
  teamSize: z.number().int().min(1).max(20),
  tasks: z.array(SprintTaskSchema),
  evals: z.array(EvalCaseSchema),
});
export type Workspace = z.infer<typeof WorkspaceSchema>;

/* ---------- API requests ---------- */

export const PrdRequestSchema = z.object({
  pitch: z
    .string()
    .trim()
    .min(20, "Pitch is too short. Write at least 20 characters.")
    .max(MAX_PITCH, `Pitch must be ${MAX_PITCH} characters or fewer.`),
});

export const SprintRequestSchema = z.object({
  prd: PrdSchema,
  sprintWeeks: z.union([z.literal(1), z.literal(2)]).default(2),
  teamSize: z.number().int().min(1).max(20).default(3),
});

const TaskContextSchema = z.object({
  title: text(500),
  userStory: z.string().max(3000),
  acceptanceCriteria: z.array(z.string().max(1000)).max(20),
});

export const EvalRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("judge"),
    category: z.enum(EVAL_CATEGORIES),
    inputPrompt: z.string().max(10000),
    expectedCriteria: text(5000),
    actualOutput: text(20000),
  }),
  z.object({
    action: z.literal("generate"),
    task: TaskContextSchema,
  }),
]);

/* ---------- Gemini responses ---------- */

export const PrdAiSchema = PrdSchema.omit({ updatedAt: true });

export const SprintAiSchema = z.object({
  tasks: z
    .array(
      z.object({
        id: text(30),
        title: text(300),
        userStory: text(1500),
        acceptanceCriteria: z.array(text(800)).min(2).max(4),
        priority: z.enum(PRIORITIES),
        storyPoints: StoryPointsSchema,
        dependencies: z.array(z.string()).max(12),
      }),
    )
    .min(1)
    .max(20),
});

export const JudgeAiSchema = z.object({
  status: z.enum(["pass", "fail", "needs_review"]),
  score: z.number().int().min(1).max(5),
  notes: text(2000),
});

export const EvalGenAiSchema = z.object({
  cases: z
    .array(
      z.object({
        category: z.enum(EVAL_CATEGORIES),
        inputPrompt: text(3000),
        expectedCriteria: text(3000),
      }),
    )
    .min(1)
    .max(6),
});
export type GeneratedCase = z.infer<typeof EvalGenAiSchema>["cases"][number];
