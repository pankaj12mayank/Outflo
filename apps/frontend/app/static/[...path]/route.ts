import { NextRequest } from "next/server";
import { proxyToInternalBackend } from "@/app/lib/proxy-upstream";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: { path?: string[] };
};

export async function GET(request: NextRequest, context: RouteContext) {
  return proxyToInternalBackend(request, "static", context.params?.path ?? []);
}
