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
        title="Portfolio"
        description="Write up your projects as short case studies and keep them in one place. Only you can see your portfolio."
      />
      <PortfolioManager initial={portfolios} />
    </div>
  );
}
