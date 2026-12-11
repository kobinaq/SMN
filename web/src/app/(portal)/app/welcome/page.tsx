import { ArrowRight } from "@/components/ui/icons";
import { WhatsAppUpdatesLink } from "@/components/join/WhatsAppUpdatesLink";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import { memberDisplayName, requireMember } from "@/lib/auth/member";
import { pageTitle } from "@/lib/brand";
import { getSiteSettings } from "@/lib/cms";
import { cta } from "@/lib/cta";
import { formatSessionTime } from "@/lib/learner-dates";
import { getMyPrograms } from "@/lib/my-programs";
import type { MyProgram } from "@/lib/my-programs-core";
import {
  firstRunAreas,
  firstRunCohortBody,
  firstRunCohortTitle,
  firstRunCopy,
  firstRunTitle,
  programWelcomeCopy,
} from "@/lib/pages/join";

export const metadata = {
  title: pageTitle(firstRunCopy.metaTitle),
};

/** Setup for the program just bought: the newest active cohort or One-on-One. */
function ProgramWelcome({ program, whatsapp }: { program: MyProgram; whatsapp: string }) {
  const steps = [
    {
      key: "program",
      title: programWelcomeCopy.programStepTitle(program.name),
      body: program.nextSession
        ? `Your first session is ${formatSessionTime(program.nextSession.sessionAt)}. ${programWelcomeCopy.programStepBody}`
        : programWelcomeCopy.programStepBody,
      action: <Button href="/app">{programWelcomeCopy.homeLabel}</Button>,
    },
    {
      key: "profile",
      title: programWelcomeCopy.profileStepTitle,
      body: programWelcomeCopy.profileStepBody,
      action: (
        <Button href="/app/profile" variant="secondary">
          {programWelcomeCopy.profileLabel}
        </Button>
      ),
    },
    {
      key: "updates",
      title: programWelcomeCopy.updatesStepTitle,
      body: programWelcomeCopy.updatesStepBody,
      action: <WhatsAppUpdatesLink href={whatsapp} />,
    },
  ];
  return (
    <section aria-labelledby="setup-heading">
      <h2 id="setup-heading" className="font-display text-xl text-text-1">
        {programWelcomeCopy.stepsHeading}
      </h2>
      <ol className="mt-4 space-y-3">
        {steps.map((step, index) => (
          <li key={step.key}>
            <Card className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <span
                aria-hidden
                className="tnum flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-edge font-display text-sm text-text-1"
              >
                {index + 1}
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-lg text-text-1">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-text-2">{step.body}</p>
                <div className="mt-4">{step.action}</div>
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** First-run screen: setup for a new enrollment, otherwise what a new member can do now. */
export default async function MemberWelcomePage() {
  const member = await requireMember("/app/welcome");
  const [site, programs] = await Promise.all([
    getSiteSettings(),
    getMyPrograms(member).catch((error) => {
      console.error("[welcome] programs failed", error);
      return [] as MyProgram[];
    }),
  ]);
  const name = memberDisplayName(member);
  const program = programs.find((item) => item.status === "active" && item.kind !== "course");

  if (program) {
    return (
      <div className="space-y-8">
        <section>
          <h1 className="font-display text-2xl text-text-1 sm:text-3xl md:text-4xl">{firstRunTitle(name)}</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-text-2 sm:text-base">{programWelcomeCopy.intro}</p>
        </section>
        <ProgramWelcome program={program} whatsapp={site.whatsappInvite} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section>
        <h1 className="font-display text-2xl text-text-1 sm:text-3xl md:text-4xl">{firstRunTitle(name)}</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-text-2 sm:text-base">{firstRunCopy.intro}</p>
      </section>

      <section aria-labelledby="first-run-areas-heading">
        <h2 id="first-run-areas-heading" className="font-display text-xl text-text-1">
          {firstRunCopy.areasHeading}
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {firstRunAreas.map((area) => (
            <li key={area.key}>
              <Card href={area.href} className="h-full">
                <h3 className="font-display text-lg text-text-1 transition-colors group-hover:text-accent">
                  {area.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-text-2">{area.body}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm text-accent">
                  {area.cta}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </span>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <Card as="section">
        <h2 className="font-display text-xl text-text-1">{firstRunCohortTitle(site.cohort)}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-2">{firstRunCohortBody(site.cohort)}</p>
        <div className="btn-row-mobile mt-5">
          <Button href={cta.applyCohort.href} variant="secondary">
            {cta.applyCohort.label}
          </Button>
          <Button href={cta.viewCohort.href} variant="ghost">
            {cta.viewCohort.label}
          </Button>
        </div>
      </Card>

      <Card as="section">
        <h2 className="font-display text-xl text-text-1">{firstRunCopy.profileHeading}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-2">{firstRunCopy.profileBody}</p>
        <div className="btn-row-mobile mt-5">
          <Button href="/app/profile">{firstRunCopy.profileLabel}</Button>
          <Button href="/app" variant="secondary">
            {firstRunCopy.homeLabel}
          </Button>
        </div>
        <div className="mt-4">
          <WhatsAppUpdatesLink href={site.whatsappInvite} />
        </div>
      </Card>
    </div>
  );
}
