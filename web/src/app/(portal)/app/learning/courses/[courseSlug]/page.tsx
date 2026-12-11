import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle, Clock, PlayCircle } from "@/components/ui/icons";
import { Button } from "@/components/ui/Button";
import { Card, ProgressBar } from "@/components/ui/Surface";
import { Chip } from "@/components/ui/Chip";
import { CohortWorkspace } from "@/components/app/CohortWorkspace";
import { requireMember } from "@/lib/auth/member";
import { assessmentHref, getMemberCourseAssessments } from "@/lib/lms-assess";
import { getCohortWorkspace, getLmsCourse } from "@/lib/lms";
import { pageTitle } from "@/lib/brand";
import { LESSON_TYPE_LABEL } from "@/lib/lesson-labels";

export const metadata = { title: pageTitle("Course") };

export default async function LmsCoursePage(props: { params: Promise<{ courseSlug: string }> }) {
  const { courseSlug } = await props.params;
  const member = await requireMember(`/app/learning/courses/${courseSlug}`);
  const [course, gradebook] = await Promise.all([
    getLmsCourse(member, courseSlug),
    getMemberCourseAssessments(member, courseSlug),
  ]);
  if (!course) notFound();

  const isCohort = course.delivery === "cohort";
  const workspace = isCohort ? await getCohortWorkspace(member, courseSlug) : null;

  const assessments = gradebook?.assessments.length ? (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-display text-xl text-text-1">Assessments</h2>
        <Link href={`/app/learning/courses/${course.slug}/grades`} className="text-sm text-accent hover:underline">
          All grades
        </Link>
      </div>
      <div className="space-y-2">
        {gradebook.assessments.map((item) => (
          <Card key={String(item.id)} href={assessmentHref(course.slug, item.id)} padded={false} className="p-4">
            <div className="flex items-center justify-between gap-3">
              <span>
                <span className="block font-display text-base text-text-1">{item.title}</span>
                <span className="mt-1 block text-xs text-text-3">
                  {item.kind}
                  {item.dueAt ? ` · due ${new Date(item.dueAt).toLocaleDateString("en-GH")}` : ""}
                </span>
              </span>
              <span className="tnum text-xs text-ai">
                {item.latest && item.latest.score != null
                  ? `${item.latest.score}/${item.latest.maxScore ?? item.totalMarks}`
                  : "Open"}
              </span>
            </div>
          </Card>
        ))}
      </div>
    </section>
  ) : null;

  const outcomesAndPrereqs = (course.learningOutcomes.length || course.prerequisites) && (
    <section className="grid gap-4 lg:grid-cols-2">
      {course.learningOutcomes.length ? (
        <Card>
          <h2 className="font-display text-lg text-text-1">Learning outcomes</h2>
          <ul className="mt-3 space-y-2 text-sm text-text-2">
            {course.learningOutcomes.map((outcome) => (
              <li key={outcome} className="flex gap-2">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
                {outcome}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {course.prerequisites ? (
        <Card>
          <h2 className="font-display text-lg text-text-1">Prerequisites</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-text-2">{course.prerequisites}</p>
        </Card>
      ) : null}
    </section>
  );

  if (isCohort && workspace) {
    return (
      <div className="space-y-7">
        <div>
          <Link href="/app/learning/courses" className="text-sm text-text-3 transition-colors hover:text-text-1">
            Courses
          </Link>
          <div className="mt-5 flex flex-wrap gap-2">
            <Chip tone="ai">Live cohort</Chip>
            {course.level ? <Chip tone="neutral">{course.level}</Chip> : null}
            {course.certificateEnabled ? <Chip tone="accent">Certificate available</Chip> : null}
          </div>
          <h1 className="mt-4 font-display text-2xl text-text-1 sm:text-3xl">{course.title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-2">{course.summary}</p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-text-3">
            {course.instructor ? <span>Facilitator · {course.instructor}</span> : null}
            {course.startDate ? <span>Starts · {course.startDate}</span> : null}
            {course.duration ? <span>{course.duration}</span> : null}
            <span className="tnum">{workspace.sessionCount} live sessions</span>
          </div>
          {gradebook?.assessments.length ? (
            <div className="mt-6">
              <Button href={`/app/learning/courses/${course.slug}/grades`} variant="secondary">
                Grades
              </Button>
            </div>
          ) : null}
        </div>

        <CohortWorkspace workspace={workspace} />
        {outcomesAndPrereqs}
        {assessments}
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <Link href="/app/learning/courses" className="text-sm text-text-3 transition-colors hover:text-text-1">
          Courses
        </Link>
        <div className="mt-5 flex flex-wrap gap-2">
          <Chip tone="neutral">{course.level}</Chip>
          {course.category ? <Chip tone="accent">{course.category}</Chip> : null}
          {course.certificateEnabled ? <Chip tone="ai">Certificate available</Chip> : null}
        </div>
        <h1 className="mt-4 font-display text-2xl text-text-1 sm:text-3xl">{course.title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-2">{course.summary}</p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs text-text-3">
          {course.instructor ? <span>Instructor · {course.instructor}</span> : null}
          <span className="tnum">
            {course.modules.length} modules · {course.lessonCount} lessons
            {course.estimatedHours ? ` · ${course.estimatedHours}h` : ""}
          </span>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button href={course.continueHref}>
            {course.percentage > 0 && course.percentage < 100
              ? "Resume lesson"
              : course.percentage >= 100
                ? "Review course"
                : "Start course"}
          </Button>
          <Button href={`/app/learning/courses/${course.slug}/grades`} variant="secondary">
            Grades
          </Button>
        </div>
      </div>

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-sm text-text-3">Course progress</h2>
            <p className="tnum mt-2 font-display text-2xl text-text-1">
              {course.completedCount} of {course.lessonCount} lessons complete
            </p>
          </div>
          <strong className="tnum font-display text-3xl text-ai">{course.percentage}%</strong>
        </div>
        <ProgressBar value={course.percentage} className="mt-4" label="Course progress" />
      </Card>

      {outcomesAndPrereqs}

      <div className="space-y-6">
        {course.modules.map((module) => (
          <section key={module.id}>
            <div className="mb-3">
              <h2 className="font-display text-xl text-text-1">{module.title}</h2>
              <p className="tnum mt-1 text-sm text-text-3">
                {module.lessons.filter((lesson) => lesson.status === "completed").length} of {module.lessons.length}{" "}
                lessons complete
              </p>
              {module.summary ? <p className="mt-1 text-sm text-text-3">{module.summary}</p> : null}
            </div>
            <div className="space-y-2">
              {module.lessons.map((lesson) => {
                const completed = lesson.status === "completed";
                return (
                  <Card
                    key={lesson.id}
                    href={lesson.href}
                    padded={false}
                    className="grid gap-4 p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center"
                  >
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full border ${
                        completed ? "border-ai/40 bg-ai-bg text-ai" : "border-edge text-text-3"
                      }`}
                    >
                      {completed ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                    </span>
                    <span>
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base text-text-1">{lesson.title}</span>
                        <span className="text-xs text-text-3">{LESSON_TYPE_LABEL[lesson.lessonType] || lesson.lessonType}</span>
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-text-3">{lesson.summary}</span>
                    </span>
                    <span className="tnum inline-flex items-center gap-2 text-xs text-text-3">
                      {lesson.lessonType === "video" ? <PlayCircle className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                      {lesson.durationMinutes ? `${lesson.durationMinutes} min` : "Open"}
                    </span>
                  </Card>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {assessments}
    </div>
  );
}
