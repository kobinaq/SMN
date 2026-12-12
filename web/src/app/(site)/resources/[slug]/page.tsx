import type { Metadata, ResolvingMetadata } from "next";
import { withDefaultShareImages } from "@/lib/share-metadata";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "@/components/ui/icons";
import { Band } from "@/components/site/kit";
import { SpecTable } from "@/components/site/layouts";
import { ResourceDownloadForm } from "@/components/resources/ResourceDownloadForm";
import { formatBlogDate, getBlogPost, getBlogPosts, getRelatedPosts } from "@/lib/blog";
import { seoTitle } from "@/lib/brand";
import { img } from "@/lib/images";
import { getResource, getResourceLibrary } from "@/lib/resources";

type Props = { params: Promise<{ slug: string }> };

// Edits, unpublishing and deletes in the CMS reach detail pages within a minute.
export const revalidate = 60;

export async function generateStaticParams() {
  const [posts, resources] = await Promise.all([
    getBlogPosts().catch(() => []),
    getResourceLibrary().catch(() => []),
  ]);
  const slugs = new Set<string>();
  for (const post of posts) slugs.add(post.slug);
  for (const resource of resources) slugs.add(resource.slug);
  return [...slugs].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug).catch(() => undefined);
  if (post) {
    const title = seoTitle(post.title);
    return withDefaultShareImages(
      {
        title,
        description: post.excerpt,
        alternates: { canonical: `/resources/${slug}` },
        openGraph: { title: title.absolute, description: post.excerpt, url: `/resources/${slug}` },
      },
      parent,
    );
  }
  const resource = await getResource(slug).catch(() => undefined);
  if (!resource) return {};
  const title = seoTitle(resource.title);
  return withDefaultShareImages(
    {
      title,
      description: resource.description,
      alternates: { canonical: `/resources/${slug}` },
      openGraph: { title: title.absolute, description: resource.description, url: `/resources/${slug}` },
    },
    parent,
  );
}

/** Minutes to read, counted from the body at about 200 words a minute. */
function readMinutes(body: readonly string[]) {
  const words = body.join(" ").split(/\s+/).filter(Boolean).length;
  return words > 0 ? Math.max(1, Math.round(words / 200)) : null;
}

/** A photo for each kind of tool. Decorative: the title says what the tool is. */
const toolImages: Record<string, string> = {
  Template: img.resBrief,
  "AI Prompts": img.resAiPrompts,
  Checklist: img.resAudit,
  Toolkit: img.resWeekly,
  Guide: img.resPortfolio,
};

export default async function ResourceOrArticlePage({ params }: Props) {
  const { slug } = await params;
  const post = await getBlogPost(slug).catch(() => undefined);

  if (post) {
    const [lede, ...rest] = post.body;
    const minutes = readMinutes(post.body);
    const allPosts = await getBlogPosts().catch(() => []);
    const [next] = getRelatedPosts(post, allPosts, 1);
    return (
      <article className="bg-canvas">
        <header className="border-b border-edge-subtle pt-[calc(5.5rem+env(safe-area-inset-top))] sm:pt-32">
          <div className="container-wide pb-10 sm:pb-14">
            <Link
              href="/resources#articles"
              className="inline-flex min-h-11 items-center gap-2 text-sm text-text-3 transition hover:text-text-1"
            >
              <ArrowLeft className="h-4 w-4" />
              All resources
            </Link>
            <h1 className="mt-8 max-w-4xl break-words font-display display-2 text-balance text-text-1">{post.title}</h1>
            {post.excerpt ? (
              <p className="mt-5 max-w-2xl text-lg leading-8 text-text-2">{post.excerpt}</p>
            ) : null}
            <p className="mt-6 flex flex-wrap gap-x-2 text-sm text-text-3">
              {[
                post.author ? <span key="author">{post.author}</span> : null,
                post.date ? (
                  <time key="date" dateTime={post.date}>
                    {formatBlogDate(post.date)}
                  </time>
                ) : null,
                post.category ? <span key="category">{post.category}</span> : null,
                minutes ? <span key="read">{minutes} min read</span> : null,
              ]
                .filter(Boolean)
                .map((part, index) => (
                  <span key={index} className="inline-flex gap-2">
                    {index > 0 ? <span aria-hidden>·</span> : null}
                    {part}
                  </span>
                ))}
            </p>
          </div>
          {post.cover ? (
            <div className="container-wide pb-10 sm:pb-14">
              <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border border-edge-subtle bg-inset sm:rounded-3xl">
                <Image src={post.cover} alt="" fill priority className="object-cover" sizes="100vw" />
              </div>
            </div>
          ) : null}
        </header>
        <div className="container-wide py-12 sm:py-16">
          <div className="mx-auto max-w-prose space-y-6 text-lg leading-8 text-text-2">
            {lede ? <p className="font-display text-2xl leading-snug text-text-1 sm:text-3xl">{lede}</p> : null}
            {rest.map((paragraph) => (
              <p key={paragraph.slice(0, 48)}>{paragraph}</p>
            ))}
          </div>
        </div>
        <Band tone="raised">
          <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
            <h2 className="font-display display-3 text-balance text-text-1 lg:col-span-4">Keep learning</h2>
            <div className="border-b border-edge-subtle lg:col-span-8">
              {next ? (
                <Link href={`/resources/${next.slug}`} className="group rule flex items-center justify-between gap-6 py-6">
                  <span className="min-w-0">
                    <span className="block break-words font-display text-xl text-balance text-text-1 transition-colors group-hover:text-accent sm:text-2xl">
                      {next.title}
                    </span>
                    <span className="mt-1 block text-sm text-text-3">Next article</span>
                  </span>
                  <ArrowRight className="h-5 w-5 shrink-0 text-accent transition-transform duration-[var(--dur-fast)] group-hover:translate-x-1" />
                </Link>
              ) : null}
              <Link href="/resources#subscribe" className="group rule flex items-center justify-between gap-6 py-6">
                <span className="min-w-0">
                  <span className="block font-display text-xl text-text-1 transition-colors group-hover:text-accent sm:text-2xl">
                    Join the TSA community
                  </span>
                  <span className="mt-1 block text-sm text-text-3">New articles and tools by email</span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-accent transition-transform duration-[var(--dur-fast)] group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </Band>
      </article>
    );
  }

  const resource = await getResource(slug).catch(() => undefined);
  if (!resource || !resource.fileUrl) notFound();

  const specs = [
    ...(resource.type ? [{ label: "Type", values: [resource.type] }] : []),
    ...(resource.format ? [{ label: "Format", values: [resource.format] }] : []),
    ...(resource.category ? [{ label: "Topic", values: [resource.category] }] : []),
  ];

  return (
    <article className="bg-canvas">
      <header className="pt-[calc(5.5rem+env(safe-area-inset-top))] sm:pt-32">
        <div className="container-wide pb-14 sm:pb-20">
          <Link
            href="/resources#tools"
            className="inline-flex min-h-11 items-center gap-2 text-sm text-text-3 transition hover:text-text-1"
          >
            <ArrowLeft className="h-4 w-4" />
            All resources
          </Link>
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-16">
            <div className="min-w-0">
              <h1 className="break-words font-display display-2 text-balance text-text-1">{resource.title}</h1>
              {resource.description ? (
                <p className="mt-5 max-w-prose text-lg leading-8 text-text-2">{resource.description}</p>
              ) : null}
              {specs.length > 0 ? <SpecTable className="mt-8 sm:mt-10" caption="About this resource" rows={specs} /> : null}
              <div className="relative mt-10 hidden aspect-[16/10] overflow-hidden rounded-3xl border border-edge-subtle bg-inset lg:block">
                <Image
                  src={toolImages[resource.type] ?? img.resCalendar}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="50vw"
                />
              </div>
            </div>
            <div className="lg:sticky lg:top-28 lg:self-start">
              <div className="rounded-2xl border border-edge-subtle bg-raised p-5 sm:rounded-3xl sm:p-8">
                <h2 className="font-display text-2xl text-text-1">Get the free download</h2>
                <div className="mt-6">
                  <ResourceDownloadForm resourceTitle={resource.title} resourceSlug={resource.slug} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>
    </article>
  );
}
