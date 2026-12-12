import type { Metadata, ResolvingMetadata } from "next";
import { withDefaultShareImages } from "@/lib/share-metadata";
import Image from "next/image";
import Link from "next/link";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { EmptyProof } from "@/components/layout/EmptyProof";
import { Band, Masthead } from "@/components/site/kit";
import { ArrowRight } from "@/components/ui/icons";
import { formatBlogDate, getBlogPosts } from "@/lib/blog";
import {
  resourcesArticles,
  resourcesCategories,
  resourcesHero,
  resourcesSeo,
  resourcesSubscribe,
  resourcesTools,
} from "@/lib/pages/resources-hub";
import { getResourceLibrary } from "@/lib/resources";

export const revalidate = 60;

export function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return withDefaultShareImages(metadata, parent);
}

const metadata: Metadata = {
  title: { absolute: resourcesSeo.title },
  description: resourcesSeo.description,
  alternates: { canonical: "/resources" },
  openGraph: { title: resourcesSeo.title, description: resourcesSeo.description, url: "/resources" },
};

/** Byline: author and date, whichever exist. */
function Byline({ author, date }: { author?: string; date?: string }) {
  if (!author && !date) return null;
  return (
    <p className="text-sm text-text-3">
      {author ? <span>{author}</span> : null}
      {author && date ? <span> · </span> : null}
      {date ? <time dateTime={date}>{formatBlogDate(date)}</time> : null}
    </p>
  );
}

export default async function ResourcesPage() {
  const [posts, library] = await Promise.all([
    getBlogPosts().catch(() => []),
    getResourceLibrary().catch(() => []),
  ]);
  const tools = library.filter((item) => Boolean(item.fileUrl));
  const [leadPost, ...morePosts] = posts;

  return (
    <>
      <Masthead title={resourcesHero.title} lede={resourcesHero.lede} />

      {/* Hub index: what is on the page, and the topics the articles cover. */}
      <Band size="sm">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-12">
          <h2 className="font-display display-3 text-balance text-text-1 lg:col-span-5">{resourcesCategories.title}</h2>
          <nav aria-label="Resources on this page" className="lg:col-span-7">
            <ul className="flex flex-wrap gap-2 sm:gap-3">
              {resourcesArticles.categories.map((category) => (
                <li key={category}>
                  <Link
                    href="#articles"
                    className="inline-flex min-h-11 items-center rounded-full border border-edge-subtle px-4 text-sm text-text-1 transition-colors hover:border-accent hover:text-accent"
                  >
                    {category}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="#tools"
                  className="inline-flex min-h-11 items-center rounded-full border border-edge-subtle px-4 text-sm text-text-1 transition-colors hover:border-accent hover:text-accent"
                >
                  Tools and templates
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </Band>

      <Band id="articles" tone="raised" className="scroll-mt-24">
        <div className="max-w-3xl">
          <h2 className="font-display display-2 text-balance text-text-1">{resourcesArticles.title}</h2>
          <p className="mt-4 text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg sm:leading-8">{resourcesArticles.lede}</p>
        </div>
        {leadPost ? (
          <ul className="mt-10 sm:mt-14">
            {/* The newest article leads, with the largest cover. */}
            <li>
              <Link
                href={`/resources/${leadPost.slug}`}
                className="group grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center lg:gap-14"
              >
                {leadPost.cover ? (
                  <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-edge-subtle bg-inset sm:rounded-3xl">
                    <Image
                      src={leadPost.cover}
                      alt=""
                      fill
                      className="object-cover transition duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
                      sizes="(min-width: 1024px) 55vw, 100vw"
                    />
                  </div>
                ) : null}
                <div className="min-w-0">
                  {leadPost.category ? <p className="text-sm text-text-3">{leadPost.category}</p> : null}
                  <h3 className="mt-2 font-display display-3 text-balance text-text-1 transition-colors group-hover:text-accent">
                    {leadPost.title}
                  </h3>
                  {leadPost.excerpt ? (
                    <p className="mt-4 max-w-prose text-base leading-relaxed text-text-2">{leadPost.excerpt}</p>
                  ) : null}
                  <div className="mt-5">
                    <Byline author={leadPost.author} date={leadPost.date} />
                  </div>
                  <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-accent">
                    Read article
                    <ArrowRight className="h-4 w-4 transition-transform duration-[var(--dur-fast)] group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            </li>
            {morePosts.length > 0 ? (
              <li className="mt-12 sm:mt-16">
                <ul className="grid gap-x-12 border-b border-edge-subtle md:grid-cols-2">
                  {morePosts.map((post) => (
                    <li key={post.slug} className="rule">
                      <Link href={`/resources/${post.slug}`} className="group flex gap-5 py-6">
                        {post.cover ? (
                          <div className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl border border-edge-subtle bg-inset sm:w-32">
                            <Image src={post.cover} alt="" fill className="object-cover" sizes="128px" />
                          </div>
                        ) : null}
                        <div className="min-w-0">
                          <h3 className="font-display text-xl text-balance text-text-1 transition-colors group-hover:text-accent">
                            {post.title}
                          </h3>
                          {post.category ? <p className="mt-1 text-sm text-text-3">{post.category}</p> : null}
                          <div className="mt-2">
                            <Byline author={post.author} date={post.date} />
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ) : null}
          </ul>
        ) : (
          <div className="mt-12">
            <EmptyProof
              title="Articles are on the way"
              body="We are preparing practical articles on social media marketing, strategy and AI. Subscribe below and we will let you know when the first ones are published."
              href="#subscribe"
              label="Get notified"
            />
          </div>
        )}
      </Band>

      <Band id="tools" className="scroll-mt-24">
        <div className="max-w-3xl">
          <h2 className="font-display display-2 text-balance text-text-1">{resourcesTools.title}</h2>
          <p className="mt-4 text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg sm:leading-8">{resourcesTools.lede}</p>
        </div>
        {tools.length > 0 ? (
          <ul className="mt-10 border-b border-edge-subtle sm:mt-14">
            {tools.map((item) => (
              <li
                key={item.slug}
                className="rule grid gap-3 py-6 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-8 sm:py-7"
              >
                <div className="min-w-0">
                  <h3 className="font-display text-xl text-text-1 sm:text-2xl">{item.title}</h3>
                  {item.description ? (
                    <p className="mt-2 max-w-prose text-sm leading-relaxed text-text-2">{item.description}</p>
                  ) : null}
                </div>
                <p className="text-sm leading-relaxed text-text-3">
                  {[item.type, item.format].filter(Boolean).join(" · ")}
                </p>
                <Link
                  href={`/resources/${item.slug}`}
                  className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent"
                >
                  Download<span className="sr-only">: {item.title}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-12">
            <EmptyProof
              title="Tools are on the way"
              body="Toolkits, checklists and templates are being prepared. Subscribe below and we will tell you when they are ready to download."
              href="#subscribe"
              label="Get notified"
            />
          </div>
        )}
      </Band>

      <Band id="subscribe" tone="raised" size="lg" className="scroll-mt-24">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-12">
          <div className="lg:col-span-6">
            <h2 className="font-display display-2 text-balance text-text-1">{resourcesSubscribe.heading}</h2>
            <p className="mt-4 max-w-prose text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg sm:leading-8">
              {resourcesSubscribe.body}
            </p>
          </div>
          <div className="lg:col-span-6">
            <NewsletterForm
              id="resources-newsletter-email"
              buttonLabel={resourcesSubscribe.button}
              successMessage={resourcesSubscribe.success}
              privacy
            />
          </div>
        </div>
      </Band>
    </>
  );
}
