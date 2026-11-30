import { revalidatePath } from "next/cache";
import { transferApiErrorResponse } from "@/features/transfers/server/transfer-api-errors";
import {
  deleteCurrentUserTransfer,
  getCurrentUserTransfer,
  updateCurrentUserTransfer,
} from "@/features/transfers/server/transfer-service";
import { getApiSession } from "@/lib/auth/api";
import { hasTrustedMutationOrigin, readJsonBody } from "@/lib/http/request";
import {
  transferIdSchema,
  updateTransferSchema,
} from "@/lib/validations/transfers";

type TransferRouteContext = {
  params: Promise<{ transferId: string }>;
};

async function parseTransferId(context: TransferRouteContext) {
  const { transferId } = await context.params;
  return transferIdSchema.safeParse(transferId);
}

export async function GET(request: Request, context: TransferRouteContext) {
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsedId = await parseTransferId(context);
  if (!parsedId.success) {
    return Response.json({ error: "Invalid transfer ID." }, { status: 400 });
  }

  try {
    const transfer = await getCurrentUserTransfer(parsedId.data);
    return Response.json({ transfer });
  } catch (error) {
    return transferApiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: TransferRouteContext) {
  if (!hasTrustedMutationOrigin(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsedId = await parseTransferId(context);
  if (!parsedId.success) {
    return Response.json({ error: "Invalid transfer ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateTransferSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid transfer changes.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const transfer = await updateCurrentUserTransfer(parsedId.data, parsed.data);
    revalidatePath("/dashboard");
    return Response.json({ transfer });
  } catch (error) {
    return transferApiErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: TransferRouteContext) {
  if (!hasTrustedMutationOrigin(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsedId = await parseTransferId(context);
  if (!parsedId.success) {
    return Response.json({ error: "Invalid transfer ID." }, { status: 400 });
  }

  try {
    await deleteCurrentUserTransfer(parsedId.data);
    revalidatePath("/dashboard");
    return new Response(null, { status: 204 });
  } catch (error) {
    return transferApiErrorResponse(error);
  }
}
