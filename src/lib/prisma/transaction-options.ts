// Interactive transactions cross an extra network hop to the database and can
// exceed Prisma's 5s default on serverless hosts (e.g. Vercel -> Neon).
export const interactiveTxDefaults = {
  maxWait: 10_000,
  timeout: 20_000,
} as const;
