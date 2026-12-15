import { NextRequest } from "next/server";
import { proxyToInternalBackend } from "@/app/lib/proxy-upstream";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: { path?: string[] };
};

async function handler(request: NextRequest, context: RouteContext) {
  return proxyToInternalBackend(request, "api", context.params?.path ?? []);
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
export const OPTIONS = handler;
export const HEAD = handler;
