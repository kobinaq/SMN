import { ArrowRight, CalendarDays, Clock, Video } from "@/components/ui/icons";
import { DownloadList } from "@/components/app/DownloadList";
import { Button } from "@/components/ui/Button";
import { Card, ProgressBar } from "@/components/ui/Surface";
import { formatLongDate, formatSessionTime } from "@/lib/learner-dates";
import type { MyProgram, ProgramSession } from "@/lib/my-programs-core";

function joinLabel(url: string) {
  if (/zoom\.us/i.test(url)) return "Join on Zoom";
  if (/meet\.google\.com/i.test(url)) return "Join on Google Meet";
  return "Join session";
}

function kindLine(program: MyProgram) {
  const parts: string[] = [];
  if (program.kind === "one-on-one") {
    parts.push(program.trainerName ? `One-on-One with ${program.trainerName}` : "One-on-One");
  } else if (program.kind === "cohort") {
    parts.push("Live cohort");
  } else {
    parts.push("Self-paced course");
  }
  if (program.startsAt && program.kind !== "course") {
    const date = formatLongDate(program.startsAt);
    if (date) parts.push(program.startsInFuture ? `Starts ${date}` : `Started ${date}`);
  }
  if (program.status === "paused") parts.push("Paused");
  if (program.status === "completed") parts.push("Completed");
  return parts.join(" · ");
}

function SessionTime({ session }: { session: ProgramSession }) {
  return (
    <p className="tnum mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-2">
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays className="h-4 w-4 text-ai" aria-hidden />
        {formatSessionTime(session.sessionAt)}
      </span>
      {session.durationMinutes ? (
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-ai" aria-hidden />
          {session.durationMinutes} min
        </span>
      ) : null}
    </p>
  );
}

function NextSession({ program }: { program: MyProgram }) {
  const session = program.nextSession;
  if (!session) {
    if (program.kind === "course") return null;
    return (
      <div className="border-t border-edge-subtle pt-4">
        <h3 className="font-display text-base text-text-1">Next session</h3>
        <p className="mt-1 text-sm text-text-3">
          {program.kind === "one-on-one"
            ? "Your trainer adds your session times and links here once they are booked."
            : "No session is scheduled right now. The next date and link will show here."}
        </p>
      </div>
    );
  }
  return (
    <div className="border-t border-edge-subtle pt-4">
      <h3 className="font-display text-base text-text-1">Next session: {session.title}</h3>
      <SessionTime session={session} />
      {session.joinUrl ? (
        <Button href={session.joinUrl} target="_blank" rel="noreferrer" variant="ai" className="mt-3 min-h-11">
          {joinLabel(session.joinUrl)}
          <Video className="h-4 w-4" aria-hidden />
        </Button>
      ) : (
        <p className="mt-2 text-sm text-text-3">The join link will show here before the session.</p>
      )}
    </div>
  );
}

function OneOnOneSessions({ program }: { program: MyProgram }) {
  if (program.kind !== "one-on-one" || !program.sessions.length) return null;
  return (
    <div className="border-t border-edge-subtle pt-4">
      <h3 className="font-display text-base text-text-1">Your sessions</h3>
      <ol className="mt-2 divide-y divide-edge-subtle">
        {program.sessions.map((session, index) => (
          <li key={String(session.id)} className="py-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-text-1">
                  Session {index + 1}: {session.title}
                </p>
                <SessionTime session={session} />
              </div>
              {!session.isPast && session.joinUrl ? (
                <a
                  href={session.joinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm text-accent hover:text-text-1"
                >
                  {joinLabel(session.joinUrl)}
                  <Video className="h-4 w-4" aria-hidden />
                </a>
              ) : session.isPast ? (
                <span className="text-xs text-text-3">Held</span>
              ) : null}
            </div>
            <DownloadList items={session.resources} className="mt-3" />
          </li>
        ))}
      </ol>
    </div>
  );
}

function Announcements({ program }: { program: MyProgram }) {
  if (!program.announcements.length) return null;
  return (
    <div className="border-t border-edge-subtle pt-4">
      <h3 className="font-display text-base text-text-1">Announcements</h3>
      <ul className="mt-2 space-y-3">
        {program.announcements.map((item) => (
          <li key={String(item.id)}>
            <p className="text-sm text-text-1">{item.title}</p>
            {item.publishedAt ? <p className="mt-0.5 text-xs text-text-3">{formatLongDate(item.publishedAt)}</p> : null}
            <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-text-2">{item.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProgramCard({ program }: { program: MyProgram }) {
  const showCoursePage = program.courseHref && program.courseHref !== program.continueHref;
  // A live program that has not got going yet: point to the setup steps.
  const showSetup = program.kind !== "course" && program.status === "active" && program.progress.percent === 0;
  return (
    <Card as="article" className="space-y-4" padded>
      <div>
        <h2 className="font-display text-xl text-text-1 sm:text-2xl">{program.name}</h2>
        <p className="mt-1 text-sm text-text-3">{kindLine(program)}</p>
      </div>

      {program.progress.label ? (
        <div>
          <p className="tnum text-sm text-text-2">{program.progress.label}</p>
          <ProgressBar value={program.progress.percent} className="mt-2" label={`${program.name} progress`} />
        </div>
      ) : null}

      <NextSession program={program} />
      <OneOnOneSessions program={program} />
      <Announcements program={program} />

      <div className="btn-row-mobile border-t border-edge-subtle pt-4">
        <Button href={program.continueHref} className="min-h-11">
          {program.continueLabel}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Button>
        {showCoursePage ? (
          <Button href={program.courseHref} variant="secondary" className="min-h-11">
            Program page
          </Button>
        ) : null}
        {showSetup ? (
          <Button href="/app/welcome" variant="ghost" className="min-h-11">
            Get set up
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
