import type { Metadata, ResolvingMetadata } from "next";
import { withDefaultShareImages } from "@/lib/share-metadata";
import { AboutPage } from "@/components/about/AboutPage";
import { aboutCmsContent, cmsMetadata, getCachedPublishedPage } from "@/lib/cms-pages";
import { aboutSeo } from "@/lib/pages/about";

export const revalidate = 60;

export async function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const cms = await getCachedPublishedPage("about");
  return withDefaultShareImages(aboutCmsContent(cms) ? cmsMetadata(cms, metadata) : metadata, parent);
}

const metadata: Metadata = {
  title: { absolute: aboutSeo.title },
  description: aboutSeo.description,
  alternates: { canonical: "/about" },
  openGraph: { title: aboutSeo.title, description: aboutSeo.description, url: "/about" },
};

export default async function AboutRoute() {
  // A published CMS page wins outside production, but only as parity content for the code component.
  // Production gets null here, and any non-parity layout falls back to the code page.
  const content = aboutCmsContent(await getCachedPublishedPage("about"));
  return content ? <AboutPage content={content} /> : <AboutPage />;
}
