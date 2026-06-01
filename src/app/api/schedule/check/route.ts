import { NextResponse } from "next/server";
import { z } from "zod";
import { checkScheduleWindow } from "@/lib/schedule";

const checkSchema = z.object({
  startAt: z.string().datetime({ offset: true }),
  endAt: z.string().datetime({ offset: true }),
});

export async function POST(request: Request) {
  const payload = checkSchema.safeParse(await request.json());

  if (!payload.success) {
    return NextResponse.json(
      {
        error: "Invalid schedule check payload",
        issues: payload.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  return NextResponse.json(checkScheduleWindow(payload.data.startAt, payload.data.endAt));
}
