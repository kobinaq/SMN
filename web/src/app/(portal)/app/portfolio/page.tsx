import { PortfolioManager } from "@/components/app/PortfolioManager";
import { PageHeader } from "@/components/ui/Surface";
import { requireMember } from "@/lib/auth/member";
import { getMemberPortfolios } from "@/lib/portfolios";
import { pageTitle } from "@/lib/brand";

export const metadata = { title: pageTitle("Portfolio") };

export default async function PortfolioPage() {
  const member = await requireMember("/app/portfolio");
  const portfolios = await getMemberPortfolios(member.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portfolio"
        title="Show how you solve problems"
        description="Turn projects into clear case studies and keep them in one place."
      />
      <PortfolioManager initial={portfolios} />
    </div>
  );
}
