import { NextRequest } from "next/server";
import { readRunLogs } from "@/lib/backend/runtime";
import { resolveRunLogPath } from "@/lib/backend/paths";
import { createReadStream, existsSync, statSync } from "node:fs";
import { watch } from "node:fs";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> },
): Promise<Response> {
  const { runId } = await params;
  const streamParam = request.nextUrl.searchParams.get("stream");

  if (streamParam === "true") {
    return streamLogs(runId, request.signal);
  }

  const tailParam = request.nextUrl.searchParams.get("tail");
  const tail = tailParam ? Number(tailParam) : 200;

  try {
    const logs = await readRunLogs(runId, Number.isFinite(tail) ? Math.max(1, tail) : 200);
    return Response.json({ logs });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ error: message }, { status: 404 });
  }
}

async function streamLogs(runId: string, signal: AbortSignal): Promise<Response> {
  const logPath = resolveRunLogPath(runId);

  if (!existsSync(logPath)) {
    return new Response("Log file not found", { status: 404 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      let lastSize = 0;
      let isReading = false;
      let watcher: ReturnType<typeof watch> | null = null;

      const sendNewLines = () => {
        if (isReading) {
          return;
        }

        try {
          const stats = statSync(logPath);
          if (stats.size > lastSize) {
            isReading = true;
            const readStart = lastSize;
            const readStream = createReadStream(logPath, { start: readStart, encoding: "utf-8" });
            
            readStream.on("data", (chunk: string | Buffer) => {
              const lines = (typeof chunk === "string" ? chunk : chunk.toString("utf-8")).split(/\r?\n/).filter((line: string) => line.length > 0);
              lines.forEach((line: string) => {
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ line })}\n\n`));
              });
            });

            readStream.on("end", () => {
              const newStats = statSync(logPath);
              lastSize = newStats.size;
              isReading = false;
              
              if (newStats.size > readStart) {
                sendNewLines();
              }
            });

            readStream.on("error", () => {
              isReading = false;
            });
          }
        } catch {
          isReading = false;
        }
      };

      sendNewLines();

      watcher = watch(logPath, (eventType) => {
        if (eventType === "change") {
          sendNewLines();
        }
      });

      const heartbeatInterval = setInterval(() => {
        controller.enqueue(encoder.encode(": heartbeat\n\n"));
      }, 30000);

      signal.addEventListener("abort", () => {
        if (watcher) {
          watcher.close();
        }
        clearInterval(heartbeatInterval);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
}
