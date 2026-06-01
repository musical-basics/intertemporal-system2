import { NextResponse } from "next/server";
import { getScheduleResolution } from "@/lib/schedule";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  return NextResponse.json(getScheduleResolution(searchParams.get("at") ?? new Date()));
}
