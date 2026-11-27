import "server-only";

import { TransactionServiceError } from "@/features/transactions/server/transaction-service";

const errorStatuses = {
  UNAUTHORIZED: 401,
  ONBOARDING_REQUIRED: 409,
  NOT_FOUND: 404,
  ACCOUNT_NOT_FOUND: 404,
  ACCOUNT_INACTIVE: 409,
  CATEGORY_NOT_FOUND: 404,
  CATEGORY_TYPE_MISMATCH: 400,
  PERIOD_NOT_FOUND: 409,
  PERIOD_CONFIRMED: 409,
  ACCOUNT_PERIOD_NOT_FOUND: 409,
} as const;

export function transactionApiErrorResponse(error: unknown) {
  if (error instanceof TransactionServiceError) {
    return Response.json(
      { error: error.message, code: error.code },
      { status: errorStatuses[error.code] },
    );
  }

  console.error("Transaction API operation failed.", error);
  return Response.json(
    { error: "Unable to process the transaction request." },
    { status: 500 },
  );
}
