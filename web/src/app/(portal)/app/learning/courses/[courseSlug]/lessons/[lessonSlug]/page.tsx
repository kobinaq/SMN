import Link from "next/link";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink, FileText, PlayCircle, ScrollText } from "@/components/ui/icons";
import { CourseCompletionBanner } from "@/components/app/CourseCompletionBanner";
import { LmsProgressButton } from "@/components/app/LmsProgressButton";
import { AITutor } from "@/components/app/AITutor";
import { DownloadList } from "@/components/app/DownloadList";
import { LessonVideo } from "@/components/app/LessonVideo";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import { requireMember } from "@/lib/auth/member";
import { getLmsLesson } from "@/lib/lms";
import { pageTitle } from "@/lib/brand";
import { DATA_SAVER_COOKIE, isSaveDataHeader, parseDataSaverChoice } from "@/lib/data-saver";
import { LESSON_TYPE_LABEL } from "@/lib/lesson-labels";


export const metadata = { title: pageTitle("Lesson") };

export default async function LmsLessonPage(
  props: { params: Promise<{ courseSlug: string; lessonSlug: string }> },
) {
  const { courseSlug, lessonSlug } = await props.params;
  const member = await requireMember(`/app/learning/courses/${courseSlug}/lessons/${lessonSlug}`);
  const lesson = await getLmsLesson(member, courseSlug, lessonSlug);
  if (!lesson) notFound();
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const dataSaverChoice = parseDataSaverChoice(cookieStore.get(DATA_SAVER_COOKIE)?.value);
  const saveDataHint = isSaveDataHeader(headerList.get("save-data"));

  const showVideoEmpty = lesson.lessonType === "video" && !lesson.youtubeEmbedUrl;
  const hasMaterials = Boolean(
    lesson.youtubeEmbedUrl ||
      lesson.body ||
      lesson.transcript ||
      lesson.downloads.length ||
      lesson.lessonType === "classroom",
  );
  const tutorEnabled = process.env.AI_TUTOR_ENABLED === "true" && lesson.course.tutorEnabled;

  return (
    <div className="space-y-7">
      <div>
        <Link href={lesson.course.href} className="text-sm text-text-3 transition-colors hover:text-text-1">
          {lesson.course.title}
        </Link>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-display text-2xl text-text-1 sm:text-3xl">{lesson.title}</h1>
            <p className="mt-2 text-sm text-text-3">
              {[
                lesson.lessonNumber > 0 ? `Lesson ${lesson.lessonNumber} of ${lesson.lessonTotal}` : "",
                lesson.moduleTitle,
                LESSON_TYPE_LABEL[lesson.lessonType] || "",
                lesson.durationMinutes > 0 ? `${lesson.durationMinutes} min` : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {lesson.summary ? (
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-text-2">{lesson.summary}</p>
            ) : null}
          </div>
          <LmsProgressButton courseId={lesson.course.id} lessonId={lesson.id} initialStatus={lesson.status} />
        </div>
        <div className="mt-5 max-w-md">
          <div className="flex items-baseline justify-between gap-3 text-xs text-text-3">
            <span>Course progress</span>
            <span className="tnum">
              {lesson.course.completedCount} of {lesson.course.lessonCount} lessons complete
            </span>
          </div>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-inset"
            role="progressbar"
            aria-label="Course progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={lesson.course.percentage}
          >
            <div className="h-full rounded-full bg-ai" style={{ width: `${lesson.course.percentage}%` }} />
          </div>
        </div>
      </div>

      <CourseCompletionBanner
        courseTitle={lesson.course.title}
        percentage={lesson.course.percentage}
        certificateEnabled={lesson.course.certificateEnabled}
        courseHref={lesson.course.href}
      />

      {lesson.youtubeEmbedUrl ? (
        <LessonVideo
          title={lesson.title}
          embedUrl={lesson.youtubeEmbedUrl}
          durationMinutes={lesson.durationMinutes}
          hasTranscript={Boolean(lesson.transcript)}
          initialChoice={dataSaverChoice}
          saveDataHint={saveDataHint}
        />
      ) : null}

      {showVideoEmpty ? (
        <Card className="border-dashed">
          <PlayCircle className="h-7 w-7 text-accent" />
          <p className="mt-4 font-display text-lg text-text-1">Video not added yet</p>
          <p className="mt-2 text-sm text-text-3">Staff can add an unlisted YouTube URL in Course Builder for this lesson.</p>
        </Card>
      ) : null}

      {lesson.lessonType === "classroom" ? (
        <Card className="border-ai/25 bg-ai-bg">
          <h2 className="font-display text-xl text-text-1">This lesson runs in Google Classroom</h2>
          <p className="mt-2 text-sm text-text-2">
            Join with the invite for your cohort, then mark the lesson complete here when you are done.
          </p>
          {lesson.sessionAt ? (
            <p className="tnum mt-3 text-sm text-text-2">
              Session ·{" "}
              {new Date(lesson.sessionAt).toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" })}
            </p>
          ) : null}
          {lesson.classroomUrl ? (
            <Button href={lesson.classroomUrl} target="_blank" rel="noreferrer" variant="ai" className="mt-5">
              Open Classroom <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <p className="mt-4 text-sm text-text-3">Staff have not added a Classroom invite for this cohort yet.</p>
          )}
        </Card>
      ) : null}

      {lesson.body ? (
        <Card>
          <div className="flex items-center gap-2 text-accent">
            <FileText className="h-4 w-4" />
            <h2 className="font-display text-lg text-text-1">
              {lesson.lessonType === "assignment" ? "Assignment" : "Lesson content"}
            </h2>
          </div>
          <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-text-2">{lesson.body}</div>
        </Card>
      ) : null}

      {lesson.transcript ? (
        <details id="transcript" className="group scroll-mt-24 rounded-[var(--radius-lg)] border border-edge-subtle bg-raised">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <ScrollText className="h-4 w-4 text-accent" aria-hidden />
              <span className="font-display text-lg text-text-1">Transcript</span>
            </span>
            <span className="text-sm text-text-3 group-open:hidden">Show</span>
            <span className="hidden text-sm text-text-3 group-open:inline">Hide</span>
          </summary>
          <div className="whitespace-pre-line border-t border-edge-subtle px-5 py-4 text-sm leading-relaxed text-text-2">
            {lesson.transcript}
          </div>
        </details>
      ) : null}

      {lesson.downloads.length ? (
        <Card>
          <h2 className="font-display text-lg text-text-1">Downloads and links</h2>
          <p className="mt-1 text-sm text-text-3">Each file shows its type and size before you download.</p>
          <DownloadList items={lesson.downloads} className="mt-4" />
        </Card>
      ) : null}

      {!hasMaterials ? (
        <Card className="border-dashed">
          <FileText className="h-7 w-7 text-accent" />
          <p className="mt-4 font-display text-lg text-text-1">Materials coming soon</p>
          <p className="mt-2 text-sm text-text-3">
            Staff have not added reading text, a transcript, a resource link, documents, or video for this lesson yet.
          </p>
        </Card>
      ) : null}

      <div className="tutor-fab-action-safe flex flex-col justify-between gap-3 border-t border-edge-subtle pt-6 sm:flex-row">
        {lesson.previousHref ? (
          <Button href={lesson.previousHref} variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            Previous
          </Button>
        ) : (
          <span />
        )}
        {lesson.nextHref ? (
          <Button href={lesson.nextHref}>
            Next
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button href={lesson.course.href} variant="secondary">
            Back to course
          </Button>
        )}
      </div>
      {tutorEnabled ? <AITutor courseId={lesson.course.id} lessonId={lesson.id} /> : null}
    </div>
  );
}
