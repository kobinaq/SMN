import { notFound } from "next/navigation";
import { StaffDeleteButton, StaffRecordForm } from "@/components/staff/StaffRecordForm";
import { StaffPageHeader, StaffPanel, StaffSection, StaffTable } from "@/components/staff/ui";
import { Button } from "@/components/ui/Button";
import { requireStaff } from "@/lib/auth/staff";
import { pageTitle } from "@/lib/brand";
import { getPayloadClient } from "@/lib/payload";
import { programFields } from "@/lib/staff/field-defs";
import { cedisLabel, pesewasToCedis } from "@/lib/staff/money";
import { PROGRAMS_HREF, PROGRAMS_ROLES, cohortStatusLabel, staffDate } from "@/lib/staff/programs";
import { getCollectionDoc, listCollection } from "@/lib/staff/records";

export const metadata = { title: pageTitle("Program", { staff: true }) };

type Props = { params: Promise<{ id: string }> };

export default async function StaffProgramPage({ params }: Props) {
  const staff = await requireStaff([...PROGRAMS_ROLES], PROGRAMS_HREF);
  const { id } = await params;
  const payload = await getPayloadClient();
  let program;
  try {
    program = await getCollectionDoc(payload, staff, "courses", id, 0);
  } catch {
    notFound();
  }
  const cohorts = await listCollection(payload, staff, "cohorts", {
    limit: 200,
    sort: "-startsAt",
    where: { course: { equals: program.id } },
  });
  const href = `${PROGRAMS_HREF}/${program.id}`;

  return (
    <div className="space-y-6">
      <StaffPageHeader eyebrow="Programs and prices" title={program.title} description={`/programs/cohorts/${program.slug}`} />
      <StaffPanel>
        <StaffRecordForm
          collection="courses"
          action="update"
          id={program.id}
          fields={programFields}
          initial={{
            title: program.title,
            status: program.status,
            summary: program.summary,
            amountCedis: pesewasToCedis(program.amount),
            slug: program.slug,
          }}
          submitLabel="Save program"
          onSuccessHref={href}
        />
      </StaffPanel>
      <StaffPanel>
        <StaffSection title="Cohorts">
          <Button href={`${href}/cohorts/new`} variant="secondary">
            Add a cohort
          </Button>
        </StaffSection>
        <p className="mb-4 text-sm text-text-3">
          The website shows the soonest cohort that is Open, with its dates, seats and price.
        </p>
        <StaffTable
          columns={["Cohort", "Status", "Starts", "Seats", "Price"]}
          empty="No cohorts yet. The website says Next cohort to be announced."
          rows={cohorts.docs.map((cohort) => ({
            key: String(cohort.id),
            href: `${PROGRAMS_HREF}/cohorts/${cohort.id}`,
            cells: [
              cohort.name,
              cohortStatusLabel(cohort.status),
              staffDate(cohort.startsAt),
              cohort.seats,
              cohort.price == null ? `${cedisLabel(program.amount)} (program default)` : cedisLabel(cohort.price),
            ],
          }))}
        />
      </StaffPanel>
      <div>
        <StaffDeleteButton collection="courses" id={program.id} redirectTo={PROGRAMS_HREF} />
      </div>
    </div>
  );
}
