import { getApiSession } from "@/lib/auth/api";
import { completeOnboarding } from "@/features/onboarding/actions/complete-onboarding";
import {
  hasTrustedMutationOrigin,
  readJsonBody,
} from "@/lib/http/request";

export async function POST(request: Request) {
  if (!hasTrustedMutationOrigin(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const session = await getApiSession(request);

  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;

  try {
    body = await readJsonBody(request);
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const result = await completeOnboarding(body);

  if (!result.success) {
    return Response.json(
      { error: result.error },
      { status: result.code === "VALIDATION_ERROR" ? 400 : 500 },
    );
  }

  return Response.json(
    { success: true },
    { status: result.created ? 201 : 200 },
  );
}
