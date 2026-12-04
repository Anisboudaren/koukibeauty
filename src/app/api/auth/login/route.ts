import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import {
  ADMIN_COOKIE,
  SESSION_COOKIE_OPTIONS,
  STUDENT_COOKIE,
  signAdminSession,
  signStudentSession,
} from "@/lib/auth/admin-session";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      identifier?: string;
      password?: string;
    };
    const identifier = (body.identifier || "").trim();
    const password = body.password || "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "أدخلي اسم المستخدم وكلمة المرور" },
        { status: 400 }
      );
    }

    const lower = identifier.toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: lower, mode: "insensitive" } },
          { phone: identifier },
          { whatsapp: identifier },
          { fullName: { equals: identifier, mode: "insensitive" } },
          { email: { startsWith: `${lower}@`, mode: "insensitive" } },
        ],
      },
    });

    if (!user || user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "بيانات الدخول غير صحيحة" },
        { status: 401 }
      );
    }

    if (!verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "بيانات الدخول غير صحيحة" },
        { status: 401 }
      );
    }

    if (user.role === "ADMIN") {
      const res = NextResponse.json({
        ok: true,
        role: "admin",
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
        },
      });
      res.cookies.set(ADMIN_COOKIE, await signAdminSession(user.id), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
      });
      res.cookies.set(STUDENT_COOKIE, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
      return res;
    }

    const res = NextResponse.json({
      ok: true,
      role: "student",
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
      },
    });
    res.cookies.set(STUDENT_COOKIE, await signStudentSession(user.id), SESSION_COOKIE_OPTIONS);
    res.cookies.set(ADMIN_COOKIE, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
    return res;
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "تعذّر الدخول" }, { status: 500 });
  }
}
