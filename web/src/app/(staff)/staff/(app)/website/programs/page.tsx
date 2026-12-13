import { OneOnOneForm } from "@/components/staff/OneOnOneForm";
import { StaffEmpty, StaffPageHeader, StaffPanel, StaffSection, StaffTable } from "@/components/staff/ui";
import { Button } from "@/components/ui/Button";
import { requireStaff } from "@/lib/auth/staff";
import { pageTitle } from "@/lib/brand";
import { getPayloadClient } from "@/lib/payload";
import { socialMediaProgram } from "@/lib/pages/programs";
import { cedisLabel, pesewasToCedis } from "@/lib/staff/money";
import { PROGRAMS_HREF, PROGRAMS_ROLES, programStatusLabel } from "@/lib/staff/programs";
import { listCollection, staffAccess } from "@/lib/staff/records";

export const metadata = { title: pageTitle("Programs and prices", { staff: true }) };

export default async function StaffProgramsPage() {
  const staff = await requireStaff([...PROGRAMS_ROLES], PROGRAMS_HREF);
  const payload = await getPayloadClient();
  const [programs, cohorts, oneOnOne] = await Promise.all([
    listCollection(payload, staff, "courses", { limit: 100, sort: "title" }),
    listCollection(payload, staff, "cohorts", { limit: 500, sort: "startsAt" }),
    payload.findGlobal({ slug: "one-on-one", depth: 0, ...staffAccess(staff) }),
  ]);
  const openCount = (id: string | number) =>
    cohorts.docs.filter((cohort) => String(cohort.course) === String(id) && cohort.status === "open").length;
  const shown = programs.docs.some((program) => program.status === "published");

  return (
    <div className="space-y-6">
      <StaffPageHeader
        eyebrow="Website"
        title="Programs and prices"
        description="What the Programs pages show: each program, its price and its cohort dates. Checkout charges these prices. Course content and live sessions stay under Learning."
        action={{ href: `${PROGRAMS_HREF}/new`, label: "New program" }}
      />
      <StaffPanel>
        <StaffSection title="Cohort programs" />
        {programs.docs.length ? (
          <StaffTable
            columns={["Program", "On the website", "Default price", "Open cohorts"]}
            rows={programs.docs.map((program) => ({
              key: String(program.id),
              href: `${PROGRAMS_HREF}/${program.id}`,
              cells: [program.title, programStatusLabel(program.status), cedisLabel(program.amount), openCount(program.id)],
            }))}
          />
        ) : null}
        {!shown ? (
          <div className="mt-4 space-y-3">
            <StaffEmpty>
              No program is shown yet, so the website lists {socialMediaProgram.title} from its page copy, with no price or
              dates. Add it here to set its price and cohorts.
            </StaffEmpty>
            {programs.docs.some((program) => program.slug === socialMediaProgram.id) ? null : (
              <Button href={`${PROGRAMS_HREF}/new?preset=site`} variant="secondary">
                Add {socialMediaProgram.title}
              </Button>
            )}
          </div>
        ) : null}
      </StaffPanel>
      <StaffPanel>
        <StaffSection title="One-on-One" aside={cedisLabel(oneOnOne.price)} />
        <OneOnOneForm
          initial={{
            priceCedis: pesewasToCedis(oneOnOne.price),
            included: (oneOnOne.included ?? []).flatMap((row) => (row.item ? [row.item] : [])),
          }}
        />
      </StaffPanel>
    </div>
  );
}
