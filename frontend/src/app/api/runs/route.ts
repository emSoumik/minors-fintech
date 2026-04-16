import { NextRequest, NextResponse } from "next/server";
import { createAndStartRun, listRuns } from "@/lib/backend/runtime";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  try {
    const runs = await listRuns();
    return NextResponse.json({ runs });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to list runs: ${String(error)}` },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json()) as { config?: Record<string, unknown> };
    const run = await createAndStartRun(body.config);
    return NextResponse.json({ run }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const status = message.includes("already active") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
