import "server-only";

import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth";
import { env } from "@/config/env";
import { trustedOrigins } from "@/config/origins";
import { prisma } from "@/lib/prisma/client";

const DAY_IN_SECONDS = 60 * 60 * 24;

export const auth = betterAuth({
  appName: "Personal Money Tracker",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, {
    provider: "postgresql",
    transaction: true,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  session: {
    expiresIn: DAY_IN_SECONDS * 7,
    updateAge: DAY_IN_SECONDS,
    freshAge: DAY_IN_SECONDS,
  },
  trustedOrigins,
});
