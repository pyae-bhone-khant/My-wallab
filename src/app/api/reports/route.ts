import { getAvailablePeriods, getMonthlyReport } from "@/features/reports/server/reports-service";
import { getApiSession } from "@/lib/auth/api";

export async function GET(request: Request) {
  if (!(await getApiSession(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const yearStr = url.searchParams.get("year");
  const monthStr = url.searchParams.get("month");

  if (!yearStr && !monthStr) {
    try {
      const result = await getAvailablePeriods();
      return Response.json(result);
    } catch (error) {
      console.error("Reports GET failed.", error);
      return Response.json({ error: "Unable to fetch reports." }, { status: 500 });
    }
  }

  const year = parseInt(yearStr ?? "");
  const month = parseInt(monthStr ?? "");

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return Response.json({ error: "Invalid year or month." }, { status: 400 });
  }

  try {
    const result = await getMonthlyReport({ year, month });
    return Response.json(result);
  } catch (error) {
    console.error("Reports GET failed.", error);
    return Response.json({ error: "Unable to fetch report." }, { status: 500 });
  }
}
