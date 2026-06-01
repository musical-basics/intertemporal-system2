import { NextResponse } from "next/server";
import { buildWeeklyReport } from "@/lib/report";
import { getMondayWeekStartKey } from "@/lib/schedule";
import { listLogs } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const weekStart = searchParams.get("weekStart") ?? getMondayWeekStartKey();
  const logs = await listLogs({ weekStart });

  return NextResponse.json(buildWeeklyReport(logs, weekStart));
}
