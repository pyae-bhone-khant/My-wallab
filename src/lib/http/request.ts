import "server-only";

import { isTrustedOrigin } from "@/config/origins";

export function hasTrustedMutationOrigin(request: Request): boolean {
  return isTrustedOrigin(request.headers.get("origin"));
}

export async function readJsonBody(request: Request): Promise<unknown> {
  return request.json();
}
