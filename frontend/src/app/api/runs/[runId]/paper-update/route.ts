import { NextRequest, NextResponse } from "next/server";
import { triggerPaperUpdate } from "@/lib/backend/runtime";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> },
): Promise<NextResponse> {
  const { runId } = await params;

  try {
    const body = (await request.json()) as {
      paperPath?: string;
      inplace?: boolean;
      outputPath?: string;
    };

    const run = await triggerPaperUpdate(runId, body);
    return NextResponse.json({ run });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
