import { revalidatePath } from "next/cache";
import { transactionApiErrorResponse } from "@/features/transactions/server/transaction-api-errors";
import {
  deleteCurrentUserTransaction,
  getCurrentUserTransaction,
  updateCurrentUserTransaction,
} from "@/features/transactions/server/transaction-service";
import { getApiSession } from "@/lib/auth/api";
import {
  hasTrustedMutationOrigin,
  readJsonBody,
} from "@/lib/http/request";
import {
  transactionIdSchema,
  updateTransactionSchema,
} from "@/lib/validations/transactions";

type TransactionRouteContext = {
  params: Promise<{ transactionId: string }>;
};

async function parseTransactionId(context: TransactionRouteContext) {
  const { transactionId } = await context.params;
  return transactionIdSchema.safeParse(transactionId);
}

export async function GET(
  request: Request,
  context: TransactionRouteContext,
) {
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsedId = await parseTransactionId(context);

  if (!parsedId.success) {
    return Response.json(
      { error: "Invalid transaction ID." },
      { status: 400 },
    );
  }

  try {
    const transaction = await getCurrentUserTransaction(parsedId.data);
    return Response.json({ transaction });
  } catch (error) {
    return transactionApiErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: TransactionRouteContext,
) {
  if (!hasTrustedMutationOrigin(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsedId = await parseTransactionId(context);

  if (!parsedId.success) {
    return Response.json(
      { error: "Invalid transaction ID." },
      { status: 400 },
    );
  }

  let body: unknown;

  try {
    body = await readJsonBody(request);
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsedBody = updateTransactionSchema.safeParse(body);

  if (!parsedBody.success) {
    return Response.json(
      {
        error: "Invalid transaction changes.",
        fields: parsedBody.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const transaction = await updateCurrentUserTransaction(
      parsedId.data,
      parsedBody.data,
    );
    revalidatePath("/dashboard");
    return Response.json({ transaction });
  } catch (error) {
    return transactionApiErrorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  context: TransactionRouteContext,
) {
  if (!hasTrustedMutationOrigin(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsedId = await parseTransactionId(context);

  if (!parsedId.success) {
    return Response.json(
      { error: "Invalid transaction ID." },
      { status: 400 },
    );
  }

  try {
    await deleteCurrentUserTransaction(parsedId.data);
    revalidatePath("/dashboard");
    return new Response(null, { status: 204 });
  } catch (error) {
    return transactionApiErrorResponse(error);
  }
}
