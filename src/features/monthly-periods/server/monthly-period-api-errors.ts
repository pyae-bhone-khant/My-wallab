import "server-only";

import { PeriodServiceError } from "@/features/monthly-periods/server/monthly-period-service";

const errorStatuses: Record<string, number> = {
  UNAUTHORIZED: 401,
  ONBOARDING_REQUIRED: 409,
  PERIOD_NOT_FOUND: 404,
  PERIOD_ALREADY_CONFIRMED: 409,
  PERIOD_NOT_CONFIRMED: 409,
  ACCOUNT_NOT_FOUND: 404,
};

export function periodApiErrorResponse(error: unknown) {
  if (error instanceof PeriodServiceError) {
    const status = errorStatuses[error.code] ?? 500;
    return Response.json(
      { error: error.message, code: error.code },
      { status },
    );
  }
  console.error("Monthly period API operation failed.", error);
  return Response.json(
    { error: "Unable to process the monthly period request." },
    { status: 500 },
  );
}
