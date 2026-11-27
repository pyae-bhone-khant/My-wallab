import "server-only";

import { env } from "@/config/env";

function normalizeOrigin(value: string): string {
  try {
    return new URL(value).origin;
  } catch {
    throw new Error(`Invalid trusted origin: ${value}`);
  }
}

export const trustedOrigins = Array.from(
  new Set([
    normalizeOrigin(env.BETTER_AUTH_URL),
    ...env.BETTER_AUTH_TRUSTED_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map(normalizeOrigin),
  ]),
);

export function isTrustedOrigin(origin: string | null): boolean {
  return origin !== null && trustedOrigins.includes(origin);
}
