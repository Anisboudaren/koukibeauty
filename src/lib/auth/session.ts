import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_COOKIE,
  STUDENT_COOKIE,
  verifyAdminSession,
  verifyStudentSession,
} from "@/lib/auth/admin-session";

export type ServerSession =
  | { role: "admin"; userId: string }
  | { role: "student"; userId: string; status: "ACTIVE" | "SUSPENDED" }
  | null;

/** Who is calling: admin (cookie + DB role), student (cookie + DB role), or nobody. */
export async function getServerSession(): Promise<ServerSession> {
  const jar = await cookies();
  const adminId = await verifyAdminSession(jar.get(ADMIN_COOKIE)?.value);
  if (adminId) {
    const u = await prisma.user.findUnique({
      where: { id: adminId },
      select: { role: true, status: true },
    });
    if (u?.role === "ADMIN" && u.status === "ACTIVE") {
      return { role: "admin", userId: adminId };
    }
  }
  const studentId = await verifyStudentSession(jar.get(STUDENT_COOKIE)?.value);
  if (studentId) {
    const u = await prisma.user.findUnique({
      where: { id: studentId },
      select: { role: true, status: true },
    });
    if (u?.role === "STUDENT") {
      return { role: "student", userId: studentId, status: u.status };
    }
  }
  return null;
}

/** For student-only endpoints: the logged-in, active student's id, or null. */
export async function getActiveStudentId(): Promise<string | null> {
  const s = await getServerSession();
  return s?.role === "student" && s.status === "ACTIVE" ? s.userId : null;
}
