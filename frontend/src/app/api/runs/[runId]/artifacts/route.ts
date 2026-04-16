import { NextResponse } from "next/server";
import { listArtifacts, readRunById } from "@/lib/backend/runtime";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ runId: string }> },
): Promise<NextResponse> {
  const { runId } = await params;

  try {
    const run = await readRunById(runId);
    const artifacts = await listArtifacts(run);
    return NextResponse.json({ runId, artifacts });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
