import "server-only";

import { CategoryServiceError } from "@/features/transactions/server/category-service";

const errorStatuses = {
  UNAUTHORIZED: 401,
  ONBOARDING_REQUIRED: 409,
  NOT_FOUND: 404,
  NAME_CONFLICT: 409,
  DEFAULT_CATEGORY: 409,
  HAS_HISTORY: 409,
} as const;

export function categoryApiErrorResponse(error: unknown) {
  if (error instanceof CategoryServiceError) {
    return Response.json(
      { error: error.message, code: error.code },
      { status: errorStatuses[error.code] },
    );
  }

  console.error("Category API operation failed.", error);
  return Response.json(
    { error: "Unable to process the category request." },
    { status: 500 },
  );
}
