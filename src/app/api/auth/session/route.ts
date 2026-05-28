import { checkAuth } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function GET() {
  const authenticated = await checkAuth();
  if (authenticated) {
    return NextResponse.json({ authenticated: true });
  }
  return NextResponse.json({ authenticated: false }, { status: 401 });
}
