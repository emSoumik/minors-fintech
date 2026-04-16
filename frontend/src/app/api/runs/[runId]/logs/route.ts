import { NextRequest, NextResponse } from "next/server";
import { readRunLogs } from "@/lib/backend/runtime";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> },
): Promise<NextResponse> {
  const { runId } = await params;
  const tailParam = request.nextUrl.searchParams.get("tail");
  const tail = tailParam ? Number(tailParam) : 200;

  try {
    const logs = await readRunLogs(runId, Number.isFinite(tail) ? Math.max(1, tail) : 200);
    return NextResponse.json({ logs });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
