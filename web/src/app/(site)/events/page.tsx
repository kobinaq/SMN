import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { withDefaultShareImages } from "@/lib/share-metadata";
import { Suspense } from "react";
import { EventCard } from "@/components/events/EventCard";
import { EventTypeNav } from "@/components/events/EventTypeNav";
import { FeaturedEvent } from "@/components/events/FeaturedEvent";
import Image from "next/image";
import { Band, CtaBand, Masthead } from "@/components/site/kit";
import { FactStrip, LabeledBlocks } from "@/components/site/layouts";
import { EmptyProof } from "@/components/layout/EmptyProof";
import { Button } from "@/components/ui/Button";
import { seoTitle } from "@/lib/brand";
import { eventTypes } from "@/lib/content";
import { cta } from "@/lib/cta";
import { eventsEnabled } from "@/lib/features";
import { formatEventDate, getEventCalendar, getNextEvent } from "@/lib/events";
import { img } from "@/lib/images";
import { getSiteSettings } from "@/lib/cms";

export function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  if (!eventsEnabled) return Promise.resolve({ robots: { index: false, follow: false } });
  return withDefaultShareImages(metadata, parent);
}

const metadata: Metadata = {
  title: seoTitle("Marketing Events Ghana"),
  description:
    "Come learn with us. Free webinars, workshops, community events, and industry conversations from Think Social Academy.",
  alternates: { canonical: "/events" },
  openGraph: { url: "/events" },
};

type Props = {
  searchParams: Promise<{ type?: string }>;
};

const formats = [
  {
    title: "Webinars",
    body: "Accessible sessions on practical marketing topics.",
  },
  {
    title: "Workshops",
    body: "Hands-on learning around specific skills and challenges.",
  },
  {
    title: "Community events",
    body: "Spaces for marketers to meet, connect, and share.",
  },
  {
    title: "Industry conversations",
    body: "Conversations with practitioners about the realities and future of marketing.",
  },
];

const expect = [
  {
    title: "Practical, not fluffy",
    body: "You leave with a workflow, a framework, or feedback you can use the same week.",
  },
  {
    title: "Space to ask questions",
    body: "Live Q&A and room to talk about real client and career situations.",
  },
  {
    title: "Connected to the Network",
    body: "Events sit alongside WhatsApp, resources, and the flagship cohort, not isolated one-offs.",
  },
];

export default async function EventsPage({ searchParams }: Props) {
  if (!eventsEnabled) notFound();
  const { type } = await searchParams;
  const [site, all] = await Promise.all([getSiteSettings(), getEventCalendar()]);
  const active =
    type && eventTypes.includes(type as (typeof eventTypes)[number]) ? type : "All";

  const next = getNextEvent(all);
  const showFeatured = active === "All" && Boolean(next);

  const displayList =
    active === "All"
      ? all.filter((e) => e.slug !== next?.slug)
      : all.filter((e) => e.type === active);

  const counts: Record<string, number> = { All: all.length };
  for (const e of all) {
    counts[e.type] = (counts[e.type] || 0) + 1;
  }

  const freeCount = all.filter((e) => e.price.toLowerCase().includes("free")).length;

  return (
    <>
      <Masthead
        image={img.eventsGathering}
        alt="Circle discussion during a TSA workshop"
        title="Come learn with us."
        lede="From free webinars and workshops to community events and industry conversations, TSA creates spaces where marketers can learn, connect, and exchange ideas."
        actions={
          <>
            {next ? <Button href={`/events/${next.slug}`}>Register for next event</Button> : null}
            <Button href={cta.joinCommunity.href} variant="secondary">
              {cta.joinCommunity.label}
            </Button>
          </>
        }
      />

      {/* The calendar at a glance, with captions people can read. */}
      <Band size="sm">
        <FactStrip
          size="display-3"
          facts={[
            { value: all.length, label: "Upcoming sessions" },
            { value: freeCount, label: "Free or open entry" },
            { value: next ? formatEventDate(next.date).split(",")[0] : "TBA", label: "Next on the calendar" },
          ]}
        />
        <div className="mt-8 sm:mt-10">
          <Suspense fallback={<div className="h-10 animate-pulse rounded-full bg-inset" />}>
            <EventTypeNav counts={counts} />
          </Suspense>
        </div>
      </Band>

      {/* Featured + list */}
      <section className="bg-raised pb-16 pt-8 sm:pb-24 sm:pt-12 md:pb-28">
        <div className="container-wide space-y-12 sm:space-y-16">
          {showFeatured && next ? <FeaturedEvent event={next} /> : null}

          {displayList.length > 0 ? (
            <div>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
                <div>
                  <h2 className="font-display text-xl text-text-1 sm:text-2xl">
                    {active === "All" ? "More on the calendar" : active}
                  </h2>
                  <p className="mt-1 text-sm text-text-3">
                    {displayList.length} event{displayList.length === 1 ? "" : "s"}
                    {active === "All" ? " · register via the event link" : ""}
                  </p>
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
                {displayList.map((event, i) => (
                  <EventCard key={event.slug} event={event} priority={i < 2} />
                ))}
              </div>
            </div>
          ) : !showFeatured ? (
            <EmptyProof
              title={
                all.length === 0
                  ? "New dates coming soon"
                  : `No ${active.toLowerCase()}s listed yet`
              }
              body={
                all.length === 0
                  ? "Create your free account so you hear about the next webinar or workshop first."
                  : "Check back soon, or browse all upcoming sessions."
              }
              href={all.length === 0 ? "/signup" : "/events"}
              label={all.length === 0 ? "Create your free account" : "Show all events"}
            />
          ) : null}
        </div>
      </section>

      {/* Event types: one typographic row, no icons. */}
      <Band>
        <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">Event types</h2>
        <dl className="mt-8 grid border-t border-edge-subtle sm:mt-12 sm:grid-cols-2 lg:grid-cols-4">
          {formats.map((item) => (
            <div
              key={item.title}
              className="border-b border-edge-subtle py-6 sm:pr-8 lg:border-b-0 lg:border-l lg:px-6 lg:py-8 lg:first:border-l-0 lg:first:pl-0"
            >
              <dt className="font-display text-xl text-text-1 sm:text-2xl">{item.title}</dt>
              <dd className="mt-3 text-base leading-relaxed text-text-2">{item.body}</dd>
            </div>
          ))}
        </dl>
      </Band>

      {/* What to expect: labeled rows beside a photo from a TSA event. */}
      <Band tone="raised" size="lg">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <h2 className="font-display display-2 text-balance text-text-1">
              Spaces where marketers can learn, connect, and exchange ideas
            </h2>
            <p className="mt-4 max-w-prose text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg sm:leading-8">
              Most sessions are free. Some have limited seats so the room stays useful. Register
              early, show up ready to participate, and bring a real question when you can.
            </p>
            <div className="relative mt-8 aspect-[4/5] max-h-[36rem] w-full overflow-hidden rounded-2xl border border-edge-subtle bg-inset sm:mt-10 sm:rounded-3xl">
              <Image
                src={img.communityEvent}
                alt="A woman and a man smiling, framed by a rattan mirror at a TSA event"
                fill
                className="object-cover"
                sizes="(min-width: 1024px) 40vw, 100vw"
              />
            </div>
          </div>
          <LabeledBlocks
            className="lg:col-span-7 lg:self-center"
            labelSize="text-xl"
            numbered
            items={expect.map((item) => ({ key: item.title, label: item.title, body: <p>{item.body}</p> }))}
          />
        </div>
      </Band>

      <CtaBand
        title="Come learn with us"
        lede="Join the community for reminders and recaps, or apply to live training when you want a full program."
        actions={
          <>
            <Button href={cta.joinCommunity.href}>
              {cta.joinCommunity.label}
            </Button>
            <Button href="/programs/cohorts/social-media-marketing" variant="light">
              Apply to cohort
            </Button>
          </>
        }
      />
    </>
  );
}
