import { NextResponse } from "next/server";
import { loadLmsStateFromDb, saveLmsStateToDb } from "@/lib/lms/db";
import { getServerSession } from "@/lib/auth/session";
import type { LmsState, Session } from "@/lib/lms/types";

export const dynamic = "force-dynamic";

const EMPTY = { students: [], courseOrders: [], certificateOrders: [], progress: [] };
const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Admin  → everything.
 * Student → only her own profile, orders, certificates and progress.
 * Nobody → empty (no database query).
 */
export async function GET() {
  try {
    const s = await getServerSession();
    if (!s) {
      return NextResponse.json({ ...EMPTY, session: null }, { headers: NO_STORE });
    }
    const data = await loadLmsStateFromDb(s.role === "admin" ? undefined : s.userId);
    const session: Session =
      s.role === "admin" ? { role: "admin" } : { role: "student", studentId: s.userId };
    return NextResponse.json({ ...data, session }, { headers: NO_STORE });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: "Failed to load LMS state" },
      { status: 500 }
    );
  }
}

/** Full snapshot save — admin only (it can delete students). */
export async function PUT(request: Request) {
  const s = await getServerSession();
  if (s?.role !== "admin") {
    return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
  }
  try {
    const body = (await request.json()) as Omit<LmsState, "session"> & {
      passwords?: Record<string, string>;
    };
    const { passwords, ...state } = body;
    await saveLmsStateToDb(state, passwords ?? {});
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: "Failed to save LMS state" },
      { status: 500 }
    );
  }
}
