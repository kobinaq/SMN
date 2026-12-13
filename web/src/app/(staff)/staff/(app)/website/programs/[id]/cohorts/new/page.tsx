import { notFound } from "next/navigation";
import { StaffRecordForm } from "@/components/staff/StaffRecordForm";
import { StaffPageHeader, StaffPanel } from "@/components/staff/ui";
import { requireStaff } from "@/lib/auth/staff";
import { pageTitle } from "@/lib/brand";
import { getPayloadClient } from "@/lib/payload";
import { cohortFields } from "@/lib/staff/field-defs";
import { PROGRAMS_HREF, PROGRAMS_ROLES } from "@/lib/staff/programs";
import { getCollectionDoc, listCollection } from "@/lib/staff/records";

export const metadata = { title: pageTitle("New cohort", { staff: true }) };

type Props = { params: Promise<{ id: string }> };

export default async function NewProgramCohortPage({ params }: Props) {
  const staff = await requireStaff([...PROGRAMS_ROLES], PROGRAMS_HREF);
  const { id } = await params;
  const payload = await getPayloadClient();
  let program;
  try {
    program = await getCollectionDoc(payload, staff, "courses", id, 0);
  } catch {
    notFound();
  }
  const programs = await listCollection(payload, staff, "courses", { limit: 100, sort: "title" });

  return (
    <div className="space-y-6">
      <StaffPageHeader
        eyebrow={program.title}
        title="New cohort"
        description="Set the status to Open when applications should start. Leave the price blank to use the program's default."
      />
      <StaffPanel>
        <StaffRecordForm
          collection="cohorts"
          fields={cohortFields(programs.docs.map((doc) => ({ id: doc.id, title: doc.title })))}
          initial={{ course: String(program.id), status: "draft" }}
          submitLabel="Create cohort"
          onSuccessHref={`${PROGRAMS_HREF}/cohorts`}
        />
      </StaffPanel>
    </div>
  );
}
