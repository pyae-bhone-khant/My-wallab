import { revalidatePath } from "next/cache";
import { transactionApiErrorResponse } from "@/features/transactions/server/transaction-api-errors";
import {
  createCurrentUserTransaction,
  listCurrentUserTransactions,
} from "@/features/transactions/server/transaction-service";
import { getApiSession } from "@/lib/auth/api";
import {
  hasTrustedMutationOrigin,
  readJsonBody,
} from "@/lib/http/request";
import {
  createTransactionSchema,
  transactionListQuerySchema,
} from "@/lib/validations/transactions";

export async function GET(request: Request) {
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = new URL(request.url).searchParams;
  const parsedQuery = transactionListQuerySchema.safeParse({
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    accountId: searchParams.get("accountId") ?? undefined,
    categoryId: searchParams.get("categoryId") ?? undefined,
    type: searchParams.get("type") ?? undefined,
    search: searchParams.get("search") ?? undefined,
  });

  if (!parsedQuery.success) {
    return Response.json(
      { error: "Invalid transaction filters." },
      { status: 400 },
    );
  }

  try {
    const result = await listCurrentUserTransactions(parsedQuery.data);
    return Response.json(result);
  } catch (error) {
    return transactionApiErrorResponse(error);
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

  const parsedBody = createTransactionSchema.safeParse(body);

  if (!parsedBody.success) {
    return Response.json(
      {
        error: "Invalid transaction details.",
        fields: parsedBody.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const transaction = await createCurrentUserTransaction(parsedBody.data);
    revalidatePath("/dashboard");
    return Response.json({ transaction }, { status: 201 });
  } catch (error) {
    return transactionApiErrorResponse(error);
  }
}
