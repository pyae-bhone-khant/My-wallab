import { categoryApiErrorResponse } from "@/features/transactions/server/category-api-errors";
import {
  createCurrentUserCategory,
  listCurrentUserCategories,
} from "@/features/transactions/server/category-service";
import { getApiSession } from "@/lib/auth/api";
import {
  hasTrustedMutationOrigin,
  readJsonBody,
} from "@/lib/http/request";
import {
  categoryListQuerySchema,
  createCategorySchema,
} from "@/lib/validations/categories";

export async function GET(request: Request) {
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = new URL(request.url).searchParams;
  const parsedQuery = categoryListQuerySchema.safeParse({
    type: searchParams.get("type") ?? undefined,
  });

  if (!parsedQuery.success) {
    return Response.json(
      { error: "Invalid category filters." },
      { status: 400 },
    );
  }

  try {
    const categories = await listCurrentUserCategories(parsedQuery.data.type);
    return Response.json({ categories });
  } catch (error) {
    return categoryApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  if (!hasTrustedMutationOrigin(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;

  try {
    body = await readJsonBody(request);
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsedBody = createCategorySchema.safeParse(body);

  if (!parsedBody.success) {
    return Response.json(
      {
        error: "Invalid category details.",
        fields: parsedBody.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const category = await createCurrentUserCategory(parsedBody.data);
    return Response.json({ category }, { status: 201 });
  } catch (error) {
    return categoryApiErrorResponse(error);
  }
}
