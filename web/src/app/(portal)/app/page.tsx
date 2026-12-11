import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";
import { ProgramCard } from "@/components/app/MyPrograms";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Feedback";
import { memberDisplayName, requireMember } from "@/lib/auth/member";
import { getMyPrograms } from "@/lib/my-programs";
import type { MyProgram } from "@/lib/my-programs-core";
import { pageTitle } from "@/lib/brand";
import { myProgramsCopy } from "@/lib/pages/join";

export const metadata = {
  title: pageTitle("My programs"),
};

export default async function MyProgramsPage() {
  const member = await requireMember("/app");
  const name = memberDisplayName(member);
  let programs: MyProgram[] = [];
  let failed = false;
  try {
    programs = await getMyPrograms(member);
  } catch (error) {
    console.error("[my-programs] failed", error);
    failed = true;
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-2xl text-text-1 sm:text-3xl md:text-4xl">{myProgramsCopy.title}</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-2 sm:text-base">{myProgramsCopy.greeting(name)}</p>
      </header>

      {failed ? (
        <EmptyState
          title={myProgramsCopy.errorTitle}
          description={myProgramsCopy.errorBody}
          action={<Button href="/app/learning">Open learning</Button>}
        />
      ) : programs.length ? (
        <section aria-label="Your programs" className="grid gap-4 lg:grid-cols-2">
          {programs.map((program) => (
            <ProgramCard key={String(program.id)} program={program} />
          ))}
        </section>
      ) : (
        <EmptyState
          title={myProgramsCopy.emptyTitle}
          description={myProgramsCopy.emptyBody}
          action={
            <>
              <Button href="/programs">{myProgramsCopy.emptyCta}</Button>
              <Button href="/app/learning/courses" variant="secondary">
                All courses
              </Button>
            </>
          }
        />
      )}

      <nav aria-label="More in your account" className="grid gap-3 sm:grid-cols-3">
        {myProgramsCopy.links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-edge-subtle bg-raised px-4 py-3 text-sm text-text-2 transition-colors hover:border-edge hover:text-text-1"
          >
            {link.label}
            <ArrowRight className="h-3.5 w-3.5 text-accent" aria-hidden />
          </Link>
        ))}
      </nav>

      {!programs.length && !failed ? (
        <p className="text-sm text-text-3">
          <Link href="/app/welcome" className="inline-flex min-h-11 items-center text-accent hover:text-text-1">
            {myProgramsCopy.firstStepsLink}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
