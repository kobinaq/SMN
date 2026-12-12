import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { NavigationProgress } from "@/components/layout/NavigationProgress";
import { SiteSettingsProvider } from "@/components/layout/SiteSettingsProvider";
import {
  SiteDocument,
  siteMetadata,
  siteViewport,
} from "@/components/layout/SiteDocument";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { PageTransition } from "@/components/motion/PageTransition";
import { JsonLd } from "@/components/seo/JsonLd";
import { getSiteSettings } from "@/lib/cms";
import { chromeProps, getCachedPublishedChrome } from "@/lib/cms-pages";

// Every public page reads Site settings here, so none may stay frozen at build time.
// The lowest revalidate in a route wins, so this covers pages that set none of their own.
export const revalidate = 60;

export const metadata = siteMetadata;
export const viewport = siteViewport;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSiteSettings();
  // Production returns null here without touching Payload, so the code chrome renders unchanged.
  const published = chromeProps(await getCachedPublishedChrome());

  return (
    <SiteDocument>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "EducationalOrganization",
          name: settings.name,
          url: settings.url,
          description: settings.description,
          ...(settings.email ? { email: settings.email } : {}),
          sameAs: [
            settings.social.instagram,
            settings.social.linkedin,
            settings.social.twitter,
          ].filter(Boolean),
        }}
      />
      <SiteSettingsProvider value={settings}>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <NavigationProgress />
        <SmoothScroll>
          <Header items={published.navItems} />
          <PageTransition>
            <main id="main" className="flex-1">
              {children}
            </main>
          </PageTransition>
          <Footer site={settings} blurb={published.footer?.blurb} columns={published.footer?.columns} />
        </SmoothScroll>
      </SiteSettingsProvider>
    </SiteDocument>
  );
}
