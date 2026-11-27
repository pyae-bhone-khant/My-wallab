import { accountApiErrorResponse } from "@/features/accounts/server/account-api-errors";
import {
  deleteCurrentUserAccount,
  getCurrentUserAccount,
  updateCurrentUserAccount,
} from "@/features/accounts/server/account-service";
import { getApiSession } from "@/lib/auth/api";
import { hasTrustedMutationOrigin, readJsonBody } from "@/lib/http/request";
import { accountIdSchema, updateAccountSchema } from "@/lib/validations/accounts";

type Ctx = { params: Promise<{ accountId: string }> };

export async function GET(request: Request, { params }: Ctx) {
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { accountId } = await params;
  if (!accountIdSchema.safeParse(accountId).success) {
    return Response.json({ error: "Invalid account ID." }, { status: 400 });
  }
  try {
    const account = await getCurrentUserAccount(accountId);
    return Response.json({ account });
  } catch (error) {
    return accountApiErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Ctx) {
  if (!hasTrustedMutationOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  if (!(await getApiSession(request))) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { accountId } = await params;
  if (!accountIdSchema.safeParse(accountId).success) {
    return Response.json({ error: "Invalid account ID." }, { status: 400 });
  }

  let body: unknown;
  try { body = await readJsonBody(request); } catch { return Response.json({ error: "Invalid JSON body." }, { status: 400 }); }

  const parsed = updateAccountSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid account changes.", fields: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  try {
    const account = await updateCurrentUserAccount(accountId, parsed.data);
    return Response.json({ account });
  } catch (error) {
    return accountApiErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Ctx) {
  if (!hasTrustedMutationOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  if (!(await getApiSession(request))) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { accountId } = await params;
  if (!accountIdSchema.safeParse(accountId).success) {
    return Response.json({ error: "Invalid account ID." }, { status: 400 });
  }

  try {
    await deleteCurrentUserAccount(accountId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return accountApiErrorResponse(error);
  }
}
