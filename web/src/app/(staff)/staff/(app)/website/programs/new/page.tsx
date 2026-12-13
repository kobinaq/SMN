import { StaffRecordForm } from "@/components/staff/StaffRecordForm";
import { StaffPageHeader, StaffPanel } from "@/components/staff/ui";
import { requireStaff } from "@/lib/auth/staff";
import { pageTitle } from "@/lib/brand";
import { socialMediaProgram } from "@/lib/pages/programs";
import { programFields } from "@/lib/staff/field-defs";
import { PROGRAMS_HREF, PROGRAMS_ROLES } from "@/lib/staff/programs";

export const metadata = { title: pageTitle("New program", { staff: true }) };

type Props = { searchParams: Promise<{ preset?: string }> };

export default async function NewProgramPage({ searchParams }: Props) {
  await requireStaff([...PROGRAMS_ROLES], `${PROGRAMS_HREF}/new`);
  // "site" starts from the program the website already shows, so its page copy and address stay.
  const preset = (await searchParams).preset === "site";
  return (
    <div className="space-y-6">
      <StaffPageHeader
        eyebrow="Website"
        title="New program"
        description="Set On the website to Shown when it's ready. Add cohort dates on the program after you create it."
      />
      <StaffPanel>
        <StaffRecordForm
          collection="courses"
          fields={programFields}
          initial={
            preset
              ? {
                  title: socialMediaProgram.title,
                  slug: socialMediaProgram.id,
                  summary: socialMediaProgram.paragraphs[0],
                  status: "published",
                }
              : { status: "coming-soon" }
          }
          submitLabel="Create program"
          onSuccessHref={PROGRAMS_HREF}
        />
      </StaffPanel>
    </div>
  );
}
