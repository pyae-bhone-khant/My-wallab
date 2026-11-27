import "server-only";

import { TransferServiceError } from "@/features/transfers/server/transfer-service";

const errorStatuses: Record<string, number> = {
  UNAUTHORIZED: 401,
  ONBOARDING_REQUIRED: 409,
  NOT_FOUND: 404,
  FROM_ACCOUNT_NOT_FOUND: 404,
  TO_ACCOUNT_NOT_FOUND: 404,
  FROM_ACCOUNT_INACTIVE: 409,
  TO_ACCOUNT_INACTIVE: 409,
  SAME_ACCOUNT: 400,
  INSUFFICIENT_BALANCE: 422,
  PERIOD_NOT_FOUND: 409,
  PERIOD_CONFIRMED: 409,
  ACCOUNT_PERIOD_NOT_FOUND: 409,
};

export function transferApiErrorResponse(error: unknown) {
  if (error instanceof TransferServiceError) {
    const status = errorStatuses[error.code] ?? 500;
    return Response.json(
      { error: error.message, code: error.code },
      { status },
    );
  }

  console.error("Transfer API operation failed.", error);
  return Response.json(
    { error: "Unable to process the transfer request." },
    { status: 500 },
  );
}
