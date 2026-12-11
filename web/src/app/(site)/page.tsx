import type { Metadata, ResolvingMetadata } from "next";
import { withDefaultShareImages } from "@/lib/share-metadata";
import { HomePage } from "@/components/home/HomePage";
import { cmsMetadata, homeCmsContent, getCachedPublishedHome } from "@/lib/cms-pages";
import { homepageSeo } from "@/lib/pages/home";

export const revalidate = 60;

export async function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const cms = await getCachedPublishedHome();
  return withDefaultShareImages(homeCmsContent(cms) ? cmsMetadata(cms, metadata) : metadata, parent);
}

const metadata: Metadata = {
  title: { absolute: homepageSeo.title },
  description: homepageSeo.description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    title: homepageSeo.title,
    description: homepageSeo.description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: homepageSeo.title,
    description: homepageSeo.description,
  },
};

export default async function Page() {
  // A published CMS home page wins outside production, but only as parity content for the code components.
  // Production gets null here, and any non-parity layout falls back to the code page.
  const content = homeCmsContent(await getCachedPublishedHome());
  return content ? <HomePage content={content} /> : <HomePage />;
}
