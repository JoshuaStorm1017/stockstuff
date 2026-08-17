"use client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-danger/30 bg-danger/5 px-6 py-16 text-center">
      <p className="text-lg font-semibold text-danger">Something went wrong</p>
      <p className="max-w-md text-sm text-muted">
        {error.message === "FORBIDDEN"
          ? "You don't have permission to view this page."
          : "An unexpected error occurred while loading this page."}
      </p>
      <button
        type="button"
        onClick={reset}
        className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:opacity-90"
      >
        Try again
      </button>
    </div>
  );
}
