import {
  periodApiErrorResponse,
} from "@/features/monthly-periods/server/monthly-period-api-errors";
import {
  confirmCurrentUserPeriod,
  getCurrentUserPeriod,
  reopenCurrentUserPeriod,
} from "@/features/monthly-periods/server/monthly-period-service";
import { getApiSession } from "@/lib/auth/api";
import { hasTrustedMutationOrigin, readJsonBody } from "@/lib/http/request";
import {
  confirmPeriodSchema,
  reopenPeriodSchema,
} from "@/lib/validations/monthly-periods";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ periodId: string }> },
) {
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { periodId } = await params;

  try {
    const period = await getCurrentUserPeriod(periodId);
    return Response.json({ period });
  } catch (error) {
    return periodApiErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ periodId: string }> },
) {
  if (!hasTrustedMutationOrigin(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { periodId } = await params;
  const url = new URL(request.url);
  const action = url.searchParams.get("action");

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (action === "reopen") {
    const parsed = reopenPeriodSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid reopen data.", fields: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    try {
      const period = await reopenCurrentUserPeriod(periodId, parsed.data);
      return Response.json({ period });
    } catch (error) {
      return periodApiErrorResponse(error);
    }
  }

  // Default action: confirm
  const parsed = confirmPeriodSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid confirmation data.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const period = await confirmCurrentUserPeriod(periodId, parsed.data);
    return Response.json({ period });
  } catch (error) {
    return periodApiErrorResponse(error);
  }
}
