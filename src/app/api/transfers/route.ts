import { revalidatePath } from "next/cache";
import { transferApiErrorResponse } from "@/features/transfers/server/transfer-api-errors";
import {
  createCurrentUserTransfer,
  listCurrentUserTransfers,
} from "@/features/transfers/server/transfer-service";
import { getApiSession } from "@/lib/auth/api";
import { hasTrustedMutationOrigin, readJsonBody } from "@/lib/http/request";
import {
  createTransferSchema,
  transferListQuerySchema,
} from "@/lib/validations/transfers";

export async function GET(request: Request) {
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const sp = url.searchParams;

  const parsed = transferListQuerySchema.safeParse({
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
    from: sp.get("from") ?? undefined,
    to: sp.get("to") ?? undefined,
    accountId: sp.get("accountId") ?? undefined,
  });

  if (!parsed.success) {
    return Response.json({ error: "Invalid transfer filters." }, { status: 400 });
  }

  try {
    const result = await listCurrentUserTransfers(parsed.data);
    return Response.json(result);
  } catch (error) {
    return transferApiErrorResponse(error);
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

  const parsed = createTransferSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid transfer details.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const transfer = await createCurrentUserTransfer(parsed.data);
    revalidatePath("/dashboard");
    return Response.json({ transfer }, { status: 201 });
  } catch (error) {
    return transferApiErrorResponse(error);
  }
}
