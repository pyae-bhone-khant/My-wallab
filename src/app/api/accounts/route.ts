import { accountApiErrorResponse } from "@/features/accounts/server/account-api-errors";
import {
  createCurrentUserAccount,
  listCurrentUserAccounts,
} from "@/features/accounts/server/account-service";
import { getApiSession } from "@/lib/auth/api";
import { hasTrustedMutationOrigin, readJsonBody } from "@/lib/http/request";
import { accountListQuerySchema, createAccountSchema } from "@/lib/validations/accounts";

export async function GET(request: Request) {
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const parsedQuery = accountListQuerySchema.safeParse({
    includeInactive: url.searchParams.get("includeInactive") ?? undefined,
  });

  if (!parsedQuery.success) {
    return Response.json({ error: "Invalid account filters." }, { status: 400 });
  }

  try {
    const accounts = await listCurrentUserAccounts(parsedQuery.data.includeInactive);
    return Response.json({ accounts });
  } catch (error) {
    return accountApiErrorResponse(error);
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

  const parsedBody = createAccountSchema.safeParse(body);
  if (!parsedBody.success) {
    return Response.json(
      { error: "Invalid account details.", fields: parsedBody.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const account = await createCurrentUserAccount(parsedBody.data);
    return Response.json({ account }, { status: 201 });
  } catch (error) {
    return accountApiErrorResponse(error);
  }
}
