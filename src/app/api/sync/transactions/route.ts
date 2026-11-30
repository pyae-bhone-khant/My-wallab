import { revalidatePath } from "next/cache";
import { transactionApiErrorResponse } from "@/features/transactions/server/transaction-api-errors";
import { syncCurrentUserTransactions } from "@/features/transactions/server/transaction-service";
import { getApiSession } from "@/lib/auth/api";
import {
  hasTrustedMutationOrigin,
  readJsonBody,
} from "@/lib/http/request";
import { syncTransactionsRequestSchema } from "@/lib/validations/transactions";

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

  const parsedBody = syncTransactionsRequestSchema.safeParse(body);

  if (!parsedBody.success) {
    return Response.json(
      {
        error: "Invalid sync payload.",
        fields: parsedBody.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const result = await syncCurrentUserTransactions(parsedBody.data.items);
    revalidatePath("/dashboard");
    revalidatePath("/transactions");
    return Response.json(result);
  } catch (error) {
    return transactionApiErrorResponse(error);
  }
}
