import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "path";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const personasPath = searchParams.get("path");

    if (!personasPath) {
      return NextResponse.json({ error: "Personas path is required" }, { status: 400 });
    }

    const absolutePath = path.resolve(process.cwd(), "..", personasPath);

    try {
      await fs.access(absolutePath);
      const content = await fs.readFile(absolutePath, "utf-8");
      const parsed = JSON.parse(content);
      const isEmpty = !Array.isArray(parsed) || parsed.length === 0;

      return NextResponse.json({ exists: true, isEmpty, count: Array.isArray(parsed) ? parsed.length : 0 });
    } catch (accessError) {
      return NextResponse.json({ exists: false, isEmpty: true });
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to check personas file" },
      { status: 500 }
    );
  }
}
