import Link from "next/link";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { FooterSubscribe } from "@/components/layout/FooterSubscribe";
import { agencyEnabled } from "@/lib/features";
import {
  footerAgencyLink,
  footerBrand,
  footerColumnHeadings,
  footerExplore,
  footerMore,
  footerPrograms,
} from "@/lib/pages/chrome";
import type { SiteConfig } from "@/lib/site";

const tapLink =
  "inline-flex min-h-11 min-w-11 items-center text-sm leading-snug text-text-2 transition hover:text-text-1 sm:text-base";

const legalLink =
  "inline-flex min-h-11 min-w-11 items-center text-sm text-text-3 transition hover:text-text-1";

const exploreLinks = agencyEnabled ? [...footerExplore, footerAgencyLink] : [...footerExplore];

const codeColumns: FooterColumn[] = [
  { heading: footerColumnHeadings.explore, links: exploreLinks },
  { heading: footerColumnHeadings.programs, links: [...footerPrograms] },
  { heading: footerColumnHeadings.more, links: [...footerMore] },
];

export type FooterColumn = { heading: string; links: Array<{ label: string; href: string }> };

/** `blurb` and `columns` come from the published CMS footer; both default to the code copy. */
export function Footer({ site, blurb, columns = codeColumns }: { site: SiteConfig; blurb?: string; columns?: FooterColumn[] }) {
  return (
    <footer className="border-t border-edge-subtle bg-raised pb-[env(safe-area-inset-bottom)]">
      <div className="container-wide pt-12 sm:pt-16 lg:pt-20">
        <FooterSubscribe />

        <div className="grid gap-12 not-first:pt-12 sm:not-first:pt-16 lg:grid-cols-12 lg:not-first:pt-20">
          <div className="lg:col-span-5">
            <Link href="/" className="inline-flex min-h-11 items-center">
              <BrandLogo className="h-16 sm:h-20" />
            </Link>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-text-2 sm:mt-5 sm:text-base">{blurb || footerBrand}</p>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:col-span-7">
            {columns.map((column) => (
              <div key={column.heading}>
                <p className="text-sm text-text-3">{column.heading}</p>
                <ul className="mt-3 sm:mt-4">
                  {column.links.map((link) => (
                    <li key={`${link.href}-${link.label}`}>
                      <Link href={link.href} className={tapLink}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-edge-subtle py-6 text-sm text-text-3 sm:mt-16 sm:flex-row sm:items-center sm:justify-between sm:py-8 lg:mt-20">
          <p>
            © {new Date().getFullYear()} {site.name}. All rights reserved.
          </p>
          <div className="flex flex-wrap gap-x-6">
            <Link href="/privacy" className={legalLink}>
              Privacy
            </Link>
            <Link href="/terms" className={legalLink}>
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
