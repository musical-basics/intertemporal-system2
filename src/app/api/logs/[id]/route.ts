import { NextResponse } from "next/server";
import { requireMutationAuth } from "@/lib/auth";
import { deleteLog } from "@/lib/store";

export const runtime = "nodejs";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const authError = requireMutationAuth(request);
  if (authError) return authError;

  const { id } = await context.params;
  const result = await deleteLog(id);

  if (!result.deleted) {
    return NextResponse.json({ error: "Log not found" }, { status: 404 });
  }

  return NextResponse.json(result);
}
