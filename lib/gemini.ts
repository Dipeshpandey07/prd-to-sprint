import "server-only";
import { ApiError, GoogleGenAI, type GenerateContentConfig, type Schema } from "@google/genai";
import { NextResponse } from "next/server";
import { z } from "zod";

const DEFAULT_MODEL = "gemini-3.8-flash";
// Tried in order when a model is overloaded, out of quota or slow.
// The timeouts add up to less than the routes' 60s maxDuration.
const FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const TIMEOUTS_MS = [22_000, 17_000, 15_000];

const isTimeout = (error: unknown) =>
  error instanceof Error && /abort|timeout/i.test(`${error.name} ${error.message}`);

const canFallBack = (error: unknown) =>
  isTimeout(error) || (error instanceof ApiError && (error.status === 429 || error.status >= 500));

async function generateWithFallback(ai: GoogleGenAI, contents: string, config: GenerateContentConfig) {
  const models = [process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL, ...FALLBACK_MODELS];
  for (let i = 0; ; i++) {
    try {
      return await ai.models.generateContent({
        model: models[i],
        contents,
        config: { ...config, abortSignal: AbortSignal.timeout(TIMEOUTS_MS[i]) },
      });
    } catch (error) {
      if (i === models.length - 1 || !canFallBack(error)) throw error;
      console.warn(`[gemini] ${models[i]} unavailable, trying ${models[i + 1]}`);
    }
  }
}

/** An error whose message is safe and useful to show to the user. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function generateJson<T>(opts: {
  system: string;
  prompt: string;
  responseSchema: Schema;
  validator: z.ZodType<T>;
  temperature?: number;
}): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      "GEMINI_API_KEY is not set. Add it to .env.local (or to Vercel Environment Variables) and try again.",
      500,
    );
  }

  const response = await generateWithFallback(new GoogleGenAI({ apiKey }), opts.prompt, {
    systemInstruction: opts.system,
    responseMimeType: "application/json",
    responseSchema: opts.responseSchema,
    temperature: opts.temperature,
  });

  if (!response.text) {
    throw new AppError("Gemini returned an empty response. Rephrase the input and try again.", 502);
  }

  let json: unknown;
  try {
    json = JSON.parse(response.text);
  } catch {
    throw new AppError("Gemini returned incomplete JSON. Try again, or shorten the input.", 502);
  }

  const parsed = opts.validator.safeParse(json);
  if (!parsed.success) {
    console.error("Gemini response failed validation:", z.prettifyError(parsed.error));
    throw new AppError("Gemini's response didn't match the expected format. Please try again.", 502);
  }
  return parsed.data;
}

function describeError(error: unknown): { message: string; status: number } {
  if (error instanceof AppError) return { message: error.message, status: error.status };

  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403 || /api key/i.test(error.message)) {
      return { message: "Gemini rejected the API key. Check GEMINI_API_KEY.", status: 502 };
    }
    if (error.status === 404) {
      return { message: "The Gemini model was not found. Check GEMINI_MODEL.", status: 502 };
    }
    if (error.status === 429) {
      return { message: "Gemini rate limit or quota reached. Wait a minute and try again.", status: 429 };
    }
    if (error.status >= 500) {
      return { message: "Gemini is temporarily overloaded. Try again in a moment.", status: 503 };
    }
    return { message: `Gemini rejected the request (HTTP ${error.status}).`, status: 502 };
  }

  if (isTimeout(error)) {
    return { message: "Gemini took too long to respond. Please try again.", status: 504 };
  }
  return { message: "Something went wrong while contacting Gemini. Please try again.", status: 500 };
}

/** Shared route wrapper: parse and validate the body, run the handler, map errors to clean JSON. */
export function jsonRoute<S extends z.ZodType>(
  schema: S,
  handler: (input: z.output<S>) => Promise<unknown>,
) {
  return async (request: Request) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
    }

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const path = issue.path.join(".");
      return NextResponse.json(
        { error: path ? `${path}: ${issue.message}` : issue.message },
        { status: 400 },
      );
    }

    try {
      return NextResponse.json(await handler(parsed.data));
    } catch (error) {
      const { message, status } = describeError(error);
      console.error(`[api] ${status} ${message}`, error instanceof AppError ? "" : error);
      return NextResponse.json({ error: message }, { status });
    }
  };
}
