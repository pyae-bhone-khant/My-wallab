import "server-only";

import { AccountServiceError } from "@/features/accounts/server/account-service";

const errorStatuses: Record<string, number> = {
  UNAUTHORIZED: 401,
  ONBOARDING_REQUIRED: 409,
  NOT_FOUND: 404,
  NAME_CONFLICT: 409,
  PERIOD_CONFIRMED: 409,
  NON_ZERO_BALANCE: 409,
  DEFAULT_ACCOUNT: 409,
  HAS_TRANSACTIONS: 409,
  HAS_HISTORY: 409,
};

export function accountApiErrorResponse(error: unknown) {
  if (error instanceof AccountServiceError) {
    return Response.json(
      { error: error.message, code: error.code },
      { status: errorStatuses[error.code] ?? 500 },
    );
  }
  console.error("Account API operation failed.", error);
  return Response.json({ error: "Unable to process the account request." }, { status: 500 });
}
