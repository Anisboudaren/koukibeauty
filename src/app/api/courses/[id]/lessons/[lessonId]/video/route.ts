import { NextResponse } from "next/server";
import { getCourseById } from "@/lib/courses";
import { buildEmbedUrl } from "@/lib/youtube";
import { getServerSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; lessonId: string }> }
) {
  const { id, lessonId } = await params;

  // Only admins and students enrolled in this course get the video.
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "سجّلي الدخول أولاً" }, { status: 401 });
  }
  if (session.role === "student") {
    const enrolled =
      session.status === "ACTIVE" &&
      (await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: session.userId, courseId: id } },
        select: { id: true },
      }));
    if (!enrolled) {
      return NextResponse.json({ error: "لا يوجد تسجيل في هذا البرنامج" }, { status: 403 });
    }
  }
  const course = await getCourseById(id);
  if (!course) {
    return NextResponse.json({ error: "الدورة غير موجودة" }, { status: 404 });
  }

  for (const mod of course.modules) {
    const lesson = mod.lessons.find((l) => l.id === lessonId);
    if (lesson?.videoId) {
      return NextResponse.json({
        videoId: lesson.videoId,
        embedUrl: buildEmbedUrl(lesson.videoId),
        title: lesson.title,
      }, { headers: { "Cache-Control": "private, no-store" } });
    }
  }

  return NextResponse.json({ error: "الدرس غير موجود" }, { status: 404 });
}
