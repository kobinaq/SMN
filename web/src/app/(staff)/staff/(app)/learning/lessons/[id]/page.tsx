import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonAttachmentsEditor } from "@/components/staff/LessonAttachmentsEditor";
import { StaffDeleteButton, StaffRecordForm } from "@/components/staff/StaffRecordForm";
import { StaffPageHeader, StaffPanel } from "@/components/staff/ui";
import { requireStaff } from "@/lib/auth/staff";
import { getPayloadClient } from "@/lib/payload";
import { lmsLessonFields } from "@/lib/staff/field-defs";
import { getCollectionDoc, relationId, toDateTimeLocal } from "@/lib/staff/records";
import { pageTitle } from "@/lib/brand";

export const metadata = { title: pageTitle("Lesson", { staff: true }) };

export default async function EditLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff(["learning", "content", "support"], "/staff/learning");
  const { id } = await params;
  const payload = await getPayloadClient();
  let doc;
  try {
    doc = await getCollectionDoc(payload, staff, "lms-lessons", id, 1);
  } catch {
    notFound();
  }

  const courseId = relationId(doc.course);
  const backHref = courseId ? `/staff/learning/courses/${courseId}?tab=curriculum` : "/staff/learning";
  const rawAttachments = (doc.attachments || []) as Array<{
    label?: string | null;
    file?: { id?: string | number; url?: string | null } | string | number | null;
  }>;
  const attachments = rawAttachments.flatMap((item, index) => {
    const file = item?.file;
    const fileId =
      file && typeof file === "object" && file.id != null
        ? file.id
        : typeof file === "string" || typeof file === "number"
          ? file
          : null;
    if (fileId == null || fileId === "") return [];
    return [
      {
        key: `${fileId}-${index}`,
        label: String(item?.label || "Download"),
        fileId,
        url: file && typeof file === "object" ? String(file.url || "") : "",
      },
    ];
  });

  return (
    <div className="space-y-6">
      <StaffPageHeader
        eyebrow="Course Builder"
        title={String(doc.title || "Lesson")}
        description="Add video, reading text, article links, and downloadable documents. YouTube is optional, not required."
      />
      <p className="text-sm text-text-3">
        <Link href={backHref} className="text-accent hover:underline">
          ← Back to curriculum
        </Link>
      </p>

      <StaffPanel>
        <div className="mb-5 rounded-2xl border border-accent/25 bg-accent-bg px-4 py-3 text-sm text-text-2">
          <p className="font-medium text-text-1">Learning materials for this lesson</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-text-2">
            <li>
              <b className="text-text-1">Lesson type.</b> Video, reading, and downloads are hosted in TSA. Classroom sessions open the Google Classroom invite. Assignments and quizzes live in Assessments, not as lesson types.
            </li>
            <li>
              <b className="text-text-1">Lesson text.</b> Paste or write the reading content / instructions.
            </li>
            <li>
              <b className="text-text-1">External resource URL.</b> Link to an article, Notion page, or Google Doc.
            </li>
            <li>
              <b className="text-text-1">YouTube URL.</b> Only if this lesson has a video.
            </li>
            <li>
              <b className="text-text-1">Documents.</b> Upload PDFs and files in the section below.
            </li>
          </ul>
        </div>
        <StaffRecordForm
          collection="lms-lessons"
          action="update"
          id={doc.id}
          fields={lmsLessonFields}
          initial={{
            title: doc.title,
            slug: doc.slug,
            summary: doc.summary,
            lessonType: doc.lessonType,
            youtubeUrl: doc.youtubeUrl || "",
            classroomUrl: doc.classroomUrl || "",
            sessionAt: toDateTimeLocal(doc.sessionAt),
            durationMinutes: doc.durationMinutes ?? "",
            body: doc.body || "",
            transcript: doc.transcript || "",
            resourceLabel: doc.resourceLabel || "",
            resourceUrl: doc.resourceUrl || "",
            status: doc.status || "draft",
          }}
          submitLabel="Save lesson"
          onSuccessHref={`/staff/learning/lessons/${doc.id}`}
        />
      </StaffPanel>

      <StaffPanel>
        <LessonAttachmentsEditor lessonId={doc.id} initial={attachments} />
      </StaffPanel>

      <StaffPanel>
        <StaffDeleteButton collection="lms-lessons" id={doc.id} redirectTo={backHref} />
      </StaffPanel>
    </div>
  );
}
