import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveStudentId } from "@/lib/auth/session";
import { getEffectivePrice } from "@/lib/types";

export const dynamic = "force-dynamic";

/** A logged-in student requests access to a course (price comes from the database). */
export async function POST(request: Request) {
  const studentId = await getActiveStudentId();
  if (!studentId) {
    return NextResponse.json({ error: "سجّلي الدخول أولاً" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as { courseId?: string };
    const courseId = body.courseId?.trim();
    if (!courseId) {
      return NextResponse.json({ error: "بيانات غير مكتملة" }, { status: 400 });
    }
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, title: true, priceType: true, price: true, promoPrice: true, archived: true },
    });
    if (!course || course.archived) {
      return NextResponse.json({ error: "البرنامج غير موجود" }, { status: 404 });
    }
    const enrolled = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: studentId, courseId } },
      select: { id: true },
    });
    if (enrolled) {
      return NextResponse.json({ error: "أنتِ مسجّلة في هذا البرنامج" }, { status: 409 });
    }
    const existing = await prisma.courseOrder.findFirst({
      where: { userId: studentId, courseId, status: "pending" },
    });
    const order =
      existing ??
      (await prisma.courseOrder.create({
        data: {
          userId: studentId,
          courseId,
          courseTitle: course.title,
          amount: getEffectivePrice(course),
          status: "pending",
        },
      }));
    return NextResponse.json({
      existing: Boolean(existing),
      order: {
        id: order.id,
        studentId: order.userId,
        courseId: order.courseId,
        courseTitle: order.courseTitle,
        amount: order.amount,
        status: order.status,
        note: order.note ?? undefined,
        createdAt: order.createdAt.toISOString(),
      },
    });
  } catch (e) {
    console.error("[POST /api/lms/orders]", e);
    return NextResponse.json({ error: "تعذّر إنشاء الطلب" }, { status: 500 });
  }
}
