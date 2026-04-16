import { NextRequest, NextResponse } from "next/server";
import { resolveArtifact } from "@/lib/backend/runtime";
import { RunArtifacts } from "@/lib/backend/types";

export const runtime = "nodejs";

function isArtifactKey(value: string): value is keyof RunArtifacts {
  return [
    "simulationResultsJson",
    "resultsCsv",
    "baselineResultsJson",
    "baselineResultsCsv",
    "metricsSummaryJson",
    "resultsFigurePng",
    "updatedPaperDocx",
    "paperBackupDocx",
  ].includes(value);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> },
): Promise<NextResponse> {
  const { runId } = await params;
  const key = request.nextUrl.searchParams.get("key") || "";

  if (!isArtifactKey(key)) {
    return NextResponse.json({ error: "Invalid artifact key." }, { status: 400 });
  }

  try {
    const artifact = await resolveArtifact(runId, key);
    return new NextResponse(artifact.content as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": artifact.contentType,
        "Content-Disposition": `attachment; filename="${artifact.fileName}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
