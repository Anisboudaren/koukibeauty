import { NextResponse } from "next/server";
import { getAdminFromCookies } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

/** Admin check. Answers 200 either way so normal visitors don't log errors. */
export async function GET() {
  const admin = await getAdminFromCookies();
  const headers = { "Cache-Control": "private, no-store" };
  if (!admin) {
    return NextResponse.json({ authenticated: false }, { headers });
  }
  return NextResponse.json(
    {
      authenticated: true,
      user: {
        id: admin.id,
        fullName: admin.fullName,
        email: admin.email,
      },
    },
    { headers }
  );
}
