import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";

const gateKindSchema = z.enum(["AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR"]);

export const logicSpecSchema = z.object({
  inputs: z.array(z.string().regex(/^[A-Z][A-Z0-9_]*$/)).min(1).max(8),
  output: z.string().regex(/^[A-Z][A-Z0-9_]*$/),
  expression: z.string().min(1).max(800),
  condition: z.string().min(1).max(600),
  summary: z.string().min(1).max(800),
  explanation: z.array(z.string().min(1).max(400)).min(2).max(7),
});

export const rawLogicSpecSchema = z.object({
  inputs: z.array(z.string()).min(1).max(8),
  output: z.string().trim().min(1).max(120),
  expression: z.string().min(1).max(800),
  condition: z.string().min(1).max(600),
  summary: z.string().min(1).max(800),
  explanation: z.array(z.string().min(1).max(400)).min(2).max(7),
});

export const challengeResponseSchema = z.object({
  id: z.string().min(1).max(48),
  title: z.string().min(2).max(120),
  statement: z.string().min(10).max(900),
  difficulty: z.enum(["starter", "core", "advanced"]),
  inputs: z.array(z.string().min(1).max(12)).min(2).max(6),
  output: z.string().min(1).max(24),
  expression: z.string().min(1).max(1200),
  goal: z.string().min(4).max(240),
  hint: z.string().min(4).max(260),
  gates: z.array(z.object({ kind: gateKindSchema, count: z.number().int().min(1).max(64) })).max(32),
});

export const reviewResponseSchema = z.object({
  summary: z.string().min(4).max(260),
  explanation: z.array(z.string().min(1).max(420)).min(1).max(6),
  hint: z.string().min(4).max(260),
});

export type LogicSpec = z.infer<typeof logicSpecSchema>;
export type RawLogicSpec = z.infer<typeof rawLogicSpecSchema>;
export type ChallengeResponse = z.infer<typeof challengeResponseSchema>;
export type ReviewResponse = z.infer<typeof reviewResponseSchema>;

const identifierPattern = /^[A-Z][A-Z0-9_]*$/;
const logicKeywords = new Set(["AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR"]);

function identifiersInExpression(expression: string) {
  return Array.from(new Set(expression.match(/[A-Z][A-Z0-9_]*/g) ?? [])).filter(
    (identifier) => !logicKeywords.has(identifier),
  );
}

/**
 * Canonicalizes natural-language display names (e.g., "الخرج") into safe circuit
 * identifiers before passing the specification to the local Boolean engine.
 */
export function normalizeLogicSpec(raw: RawLogicSpec): LogicSpec {
  const equalsIndex = raw.expression.indexOf("=");
  const declaredOutput =
    equalsIndex >= 0
      ? raw.expression.slice(0, equalsIndex).trim().toUpperCase()
      : raw.output.trim().toUpperCase();
  const output = identifierPattern.test(declaredOutput) ? declaredOutput : "Y";
  const expressionBody =
    equalsIndex >= 0 ? raw.expression.slice(equalsIndex + 1).trim() : raw.expression.trim();
  const expression = `${output} = ${expressionBody}`;
  const derivedInputs = identifiersInExpression(expressionBody).filter(
    (identifier) => identifier !== output,
  );
  const providedInputs = raw.inputs
    .map((input) => input.trim().toUpperCase())
    .filter((input) => identifierPattern.test(input));
  const inputs = (derivedInputs.length ? derivedInputs : providedInputs).slice(0, 8);

  return logicSpecSchema.parse({
    ...raw,
    output,
    inputs: inputs.length ? inputs : ["A"],
    expression,
  });
}

type RequestWindow = { startedAt: number; count: number };
const requestWindows = new Map<string, RequestWindow>();
const MAX_REQUESTS_PER_MINUTE = 10;

function getClientKey(req: { headers?: Record<string, unknown>; ip?: string }) {
  const forwarded = req.headers?.["x-forwarded-for"];
  return typeof forwarded === "string"
    ? forwarded.split(",")[0]?.trim() || "unknown"
    : req.ip || "unknown";
}

function takeRateLimit(req: { headers?: Record<string, unknown>; ip?: string }) {
  const clientKey = getClientKey(req);
  const now = Date.now();
  const window = requestWindows.get(clientKey);
  if (!window || now - window.startedAt >= 60_000) {
    requestWindows.set(clientKey, { startedAt: now, count: 1 });
    return;
  }
  if (window.count >= MAX_REQUESTS_PER_MINUTE) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Please wait a moment before sending another AI request.",
    });
  }
  window.count += 1;
}

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "AI assistant is temporarily unavailable (GEMINI_API_KEY not configured).",
    });
  }
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.6-flash";
  return { apiKey, model };
}

async function callGeminiJson<T>(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
  schema: z.ZodType<T>,
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 65_000);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 1200);
      console.error("[Gemini] upstream error", { status: response.status, model, detail });
      if (response.status === 429) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "AI assistant quota is temporarily exhausted.",
        });
      }
      throw new TRPCError({
        code: "BAD_GATEWAY",
        message: "AI assistant is temporarily unavailable.",
      });
    }
    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new TRPCError({ code: "BAD_GATEWAY", message: "AI assistant returned no solution." });
    }
    try {
      return schema.parse(JSON.parse(text));
    } catch {
      console.error("[Gemini] invalid structured response", { preview: text.slice(0, 400) });
      throw new TRPCError({
        code: "BAD_GATEWAY",
        message: "AI assistant returned an invalid solution.",
      });
    }
  } catch (error) {
    if (error instanceof TRPCError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new TRPCError({
        code: "TIMEOUT",
        message: "AI assistant took too long to respond.",
      });
    }
    console.error("[Gemini] request failed", error instanceof Error ? error.message : "unknown");
    throw new TRPCError({
      code: "BAD_GATEWAY",
      message: "AI assistant is temporarily unavailable.",
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

const solveSystemPrompt = `You are LogicLab Pro, a careful digital-logic teaching assistant. Understand the user's Arabic or English circuit question and return ONLY valid JSON matching the requested schema. Produce one purely combinational Boolean solution using only uppercase input identifiers (e.g. A, B, C, P, Q, R) and the operators AND, OR, NOT, NAND, NOR, XOR, XNOR with parentheses. For voting/majority problems use the exact majority expression. For two switches toggling one lamp use XOR. The expression must use every listed input and be independently verifiable by a local Boolean engine. Write summary, condition, and explanation in the requested locale language. Do not mention models, providers, APIs, or keys.`;

const challengeSystemPrompt = `You create independent digital-logic practice challenges for students. Return ONLY valid JSON matching the requested schema. The challenge must be solvable in a combinational circuit editor, use 2 to 6 uppercase binary inputs, one uppercase output, and an expression using only variables, parentheses, AND, OR, NOT, NAND, NOR, XOR, XNOR. Use Arabic when locale is ar and English when locale is en. Make the statement practical and unambiguous. Do not reveal the expression in the statement; the expression is used privately by the local evaluator.`;

const reviewSystemPrompt = `You are a patient digital-logic tutor. Review a student's circuit attempt using the deterministic evaluator facts supplied by the app. Return ONLY valid JSON matching the requested schema. Explain the first meaningful mistake in simple language, refer to input/output values when useful, and give one small next hint without giving away the entire solution immediately. Use Arabic when locale is ar and English when locale is en.`;

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  logicAi: router({
    solve: publicProcedure
      .input(
        z.object({
          prompt: z.string().trim().min(3).max(4000),
          locale: z.enum(["en", "ar"]).default("ar"),
        }),
      )
      .mutation(async ({ input, ctx }): Promise<LogicSpec> => {
        const { apiKey, model } = getGeminiConfig();
        takeRateLimit(ctx.req);
        const language = input.locale === "ar" ? "Arabic" : "English";
        const raw = await callGeminiJson(
          apiKey,
          model,
          {
            systemInstruction: { parts: [{ text: solveSystemPrompt }] },
            contents: [
              {
                role: "user",
                parts: [{ text: `Response language: ${language}.\nProblem:\n${input.prompt}` }],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  inputs: { type: "ARRAY", items: { type: "STRING" } },
                  output: { type: "STRING" },
                  expression: { type: "STRING" },
                  condition: { type: "STRING" },
                  summary: { type: "STRING" },
                  explanation: { type: "ARRAY", items: { type: "STRING" } },
                },
                required: ["inputs", "output", "expression", "condition", "summary", "explanation"],
              },
            },
          },
          rawLogicSpecSchema,
        );
        return normalizeLogicSpec(raw);
      }),

    generateChallenge: publicProcedure
      .input(
        z.object({
          locale: z.enum(["ar", "en"]).default("ar"),
          difficulty: z.enum(["starter", "core", "advanced"]).default("core"),
          topic: z
            .enum(["gates", "truth-table", "boolean", "combinational"])
            .default("combinational"),
        }),
      )
      .mutation(async ({ input, ctx }): Promise<ChallengeResponse> => {
        const { apiKey, model } = getGeminiConfig();
        takeRateLimit(ctx.req);
        return callGeminiJson(
          apiKey,
          model,
          {
            systemInstruction: { parts: [{ text: challengeSystemPrompt }] },
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `Locale: ${input.locale}. Difficulty: ${input.difficulty}. Topic: ${input.topic}. Generate one fresh independent digital logic challenge.`,
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  id: { type: "STRING" },
                  title: { type: "STRING" },
                  statement: { type: "STRING" },
                  difficulty: { type: "STRING", enum: ["starter", "core", "advanced"] },
                  inputs: { type: "ARRAY", items: { type: "STRING" } },
                  output: { type: "STRING" },
                  expression: { type: "STRING" },
                  goal: { type: "STRING" },
                  hint: { type: "STRING" },
                  gates: {
                    type: "ARRAY",
                    items: {
                      type: "OBJECT",
                      properties: {
                        kind: {
                          type: "STRING",
                          enum: ["AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR"],
                        },
                        count: { type: "INTEGER" },
                      },
                      required: ["kind", "count"],
                    },
                  },
                },
                required: [
                  "id",
                  "title",
                  "statement",
                  "difficulty",
                  "inputs",
                  "output",
                  "expression",
                  "goal",
                  "hint",
                  "gates",
                ],
              },
            },
          },
          challengeResponseSchema,
        );
      }),

    reviewChallenge: publicProcedure
      .input(
        z.object({
          locale: z.enum(["ar", "en"]).default("ar"),
          challenge: z.object({
            title: z.string().max(120),
            statement: z.string().max(900),
            expression: z.string().max(1200),
            inputs: z.array(z.string().max(12)).max(6),
            output: z.string().max(24),
          }),
          attempt: z.object({
            expression: z.string().max(1200),
            mismatch: z.string().max(240).nullable(),
            passedRows: z.number().int().min(0).max(256),
            totalRows: z.number().int().min(1).max(256),
            gateCount: z.number().int().min(0).max(128),
            hasFloatingInputs: z.boolean(),
          }),
        }),
      )
      .mutation(async ({ input, ctx }): Promise<ReviewResponse> => {
        const { apiKey, model } = getGeminiConfig();
        takeRateLimit(ctx.req);
        return callGeminiJson(
          apiKey,
          model,
          {
            systemInstruction: { parts: [{ text: reviewSystemPrompt }] },
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: [
                      `Locale: ${input.locale}`,
                      `Challenge title: ${input.challenge.title}`,
                      `Challenge statement: ${input.challenge.statement}`,
                      `Expected expression: ${input.challenge.expression}`,
                      `Inputs: ${input.challenge.inputs.join(", ")}; output: ${input.challenge.output}`,
                      `Student expression: ${input.attempt.expression || "unconnected"}`,
                      `Attempt facts: mismatch=${input.attempt.mismatch}; passedRows=${input.attempt.passedRows}/${input.attempt.totalRows}; gateCount=${input.attempt.gateCount}; floatingInputs=${input.attempt.hasFloatingInputs}`,
                    ].join("\n"),
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  summary: { type: "STRING" },
                  explanation: { type: "ARRAY", items: { type: "STRING" } },
                  hint: { type: "STRING" },
                },
                required: ["summary", "explanation", "hint"],
              },
            },
          },
          reviewResponseSchema,
        );
      }),
  }),
});

export type AppRouter = typeof appRouter;
