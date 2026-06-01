import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMutationAuth } from "@/lib/auth";
import { createLog, listLogs } from "@/lib/store";

export const runtime = "nodejs";

const logSchema = z.object({
  title: z.string().min(1).max(180),
  durationMinutes: z.coerce.number().int().positive().max(24 * 60),
  occurredAt: z.string().datetime({ offset: true }).optional(),
  notes: z.string().max(1000).nullable().optional(),
  tags: z.array(z.string().min(1).max(32)).max(12).optional(),
  source: z.string().min(1).max(40).optional(),
  blockId: z.string().min(1).optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = searchParams.get("limit") ? Number(searchParams.get("limit")) : undefined;
  const weekStart = searchParams.get("weekStart") ?? undefined;
  const logs = await listLogs({ weekStart, limit });

  return NextResponse.json({ logs });
}

export async function POST(request: Request) {
  const authError = requireMutationAuth(request);
  if (authError) return authError;

  const payload = logSchema.safeParse(await request.json());
  if (!payload.success) {
    return NextResponse.json(
      {
        error: "Invalid log payload",
        issues: payload.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const log = await createLog(payload.data);
  return NextResponse.json({ log }, { status: 201 });
}
