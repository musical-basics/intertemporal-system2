import { NextResponse } from "next/server";

export function requireMutationAuth(request: Request) {
  const expected = process.env.INTERTEMPORAL_API_KEY;
  if (!expected) return null;

  const authorization = request.headers.get("authorization");
  const apiKey = request.headers.get("x-api-key");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : null;

  if (token === expected || apiKey === expected) return null;

  return NextResponse.json(
    {
      error: "Unauthorized",
      message: "Send Authorization: Bearer <INTERTEMPORAL_API_KEY> or x-api-key.",
    },
    { status: 401 },
  );
}
