import {
  periodApiErrorResponse,
} from "@/features/monthly-periods/server/monthly-period-api-errors";
import {
  listCurrentUserPeriods,
} from "@/features/monthly-periods/server/monthly-period-service";
import { getApiSession } from "@/lib/auth/api";

export async function GET(request: Request) {
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await listCurrentUserPeriods();
    return Response.json(result);
  } catch (error) {
    return periodApiErrorResponse(error);
  }
}
