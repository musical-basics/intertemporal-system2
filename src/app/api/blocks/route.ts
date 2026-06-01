import { NextResponse } from "next/server";
import { buildWeekBlocks, getMondayWeekStartKey, getScheduleResolution, TIME_ZONE } from "@/lib/schedule";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const at = searchParams.get("at") ?? undefined;
  const weekStart = searchParams.get("weekStart") ?? getMondayWeekStartKey(at ?? new Date());
  const day = searchParams.get("day")?.toLowerCase();
  const period = searchParams.get("period")?.toLowerCase();
  const blocks = buildWeekBlocks(weekStart);
  const filtered = blocks.filter((block) => {
    if (day && block.day.toLowerCase() !== day) return false;
    if (period && block.period !== period) return false;
    return true;
  });

  return NextResponse.json({
    timezone: TIME_ZONE,
    weekStart,
    current: getScheduleResolution(at ?? new Date()),
    blocks: filtered,
  });
}
