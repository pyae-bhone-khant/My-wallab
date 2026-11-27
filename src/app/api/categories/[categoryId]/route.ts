import { categoryApiErrorResponse } from "@/features/transactions/server/category-api-errors";
import {
  deleteCurrentUserCategory,
  updateCurrentUserCategory,
} from "@/features/transactions/server/category-service";
import { getApiSession } from "@/lib/auth/api";
import {
  hasTrustedMutationOrigin,
  readJsonBody,
} from "@/lib/http/request";
import {
  categoryIdSchema,
  updateCategorySchema,
} from "@/lib/validations/categories";

type CategoryRouteContext = {
  params: Promise<{ categoryId: string }>;
};

async function parseCategoryId(context: CategoryRouteContext) {
  const { categoryId } = await context.params;
  return categoryIdSchema.safeParse(categoryId);
}

export async function PATCH(request: Request, context: CategoryRouteContext) {
  if (!hasTrustedMutationOrigin(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsedId = await parseCategoryId(context);

  if (!parsedId.success) {
    return Response.json({ error: "Invalid category ID." }, { status: 400 });
  }

  let body: unknown;

  try {
    body = await readJsonBody(request);
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsedBody = updateCategorySchema.safeParse(body);

  if (!parsedBody.success) {
    return Response.json(
      {
        error: "Invalid category changes.",
        fields: parsedBody.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const category = await updateCurrentUserCategory(
      parsedId.data,
      parsedBody.data,
    );
    return Response.json({ category });
  } catch (error) {
    return categoryApiErrorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  context: CategoryRouteContext,
) {
  if (!hasTrustedMutationOrigin(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsedId = await parseCategoryId(context);

  if (!parsedId.success) {
    return Response.json({ error: "Invalid category ID." }, { status: 400 });
  }

  try {
    await deleteCurrentUserCategory(parsedId.data);
    return new Response(null, { status: 204 });
  } catch (error) {
    return categoryApiErrorResponse(error);
  }
}
