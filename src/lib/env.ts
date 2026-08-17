import path from "node:path";

/**
 * Central place for reading environment configuration with safe local defaults.
 * Nothing here requires an external or paid service.
 */

function projectRoot() {
  return process.cwd();
}

export function getDatabaseFilePath(): string {
  const raw = process.env.DATABASE_URL ?? "file:./prisma/stockstuff.db";
  const withoutScheme = raw.replace(/^file:/, "");
  return path.isAbsolute(withoutScheme)
    ? withoutScheme
    : path.join(projectRoot(), withoutScheme);
}

export function getDatabaseUrl(): string {
  return `file:${getDatabaseFilePath()}`;
}

let warnedAboutSecret = false;

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    if (!warnedAboutSecret && process.env.NODE_ENV !== "production") {
      warnedAboutSecret = true;
      console.warn(
        "[stockstuff] SESSION_SECRET is not set — using an insecure dev-only default. " +
          "Set SESSION_SECRET to a long random string before deploying.",
      );
    }
    return "dev-only-insecure-secret-change-me";
  }
  return secret;
}
