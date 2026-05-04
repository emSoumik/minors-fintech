import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "path";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { personas, path: personasPath } = body;

    if (!Array.isArray(personas)) {
      return NextResponse.json({ error: "Personas must be an array" }, { status: 400 });
    }

    if (!personasPath) {
      return NextResponse.json({ error: "Personas path is required" }, { status: 400 });
    }

    const absolutePath = path.resolve(process.cwd(), "..", personasPath);
    const dir = path.dirname(absolutePath);

    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(absolutePath, JSON.stringify(personas, null, 2), "utf-8");

    return NextResponse.json({ success: true, count: personas.length });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save personas" },
      { status: 500 }
    );
  }
}
