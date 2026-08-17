import { ZodError } from "zod";

export type ActionState =
  | { ok?: false; error?: string; fieldErrors?: Record<string, string> }
  | { ok: true; message?: string }
  | undefined;

/** Turn a thrown error (zod / auth / domain) into a friendly ActionState. */
export function toActionError(err: unknown): ActionState {
  if (err instanceof ZodError) {
    return { error: err.issues[0]?.message ?? "Invalid input" };
  }
  if (err instanceof Error) {
    if (err.message === "UNAUTHENTICATED") {
      return { error: "You must be signed in." };
    }
    if (err.message === "FORBIDDEN") {
      return { error: "You don't have permission to do that." };
    }
    return { error: err.message };
  }
  return { error: "Something went wrong." };
}

/** Detect Next.js redirect() control-flow errors so we can re-throw them. */
export function isRedirectError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    typeof (err as { digest: unknown }).digest === "string" &&
    (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}
