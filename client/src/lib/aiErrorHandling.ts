export function isHandledAiFallbackError(error: unknown): boolean {
  const code =
    typeof error === "object" && error !== null && "data" in error
      ? (error as { data?: { code?: string } }).data?.code
      : typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code)
        : undefined;
  if (code && ["TOO_MANY_REQUESTS", "PRECONDITION_FAILED", "BAD_GATEWAY", "TIMEOUT"].includes(code)) {
    return true;
  }
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message?: unknown }).message)
        : "";
  return /quota|temporarily unavailable|too long|wait a moment|failed to fetch|network|GEMINI_API_KEY|timeout|503|429/i.test(
    message,
  );
}

export async function resolveAssistantResult<T>(
  runRemote: () => Promise<T>,
  runLocalFallback: () => T,
): Promise<{ value: T; usedFallback: boolean }> {
  try {
    return { value: await runRemote(), usedFallback: false };
  } catch (error) {
    if (isHandledAiFallbackError(error)) {
      return { value: runLocalFallback(), usedFallback: true };
    }
    throw error;
  }
}
