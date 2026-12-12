import type { Metadata, ResolvingMetadata } from "next";
import { withDefaultShareImages } from "@/lib/share-metadata";
import { ArrowRight, ArrowUpRight } from "@/components/ui/icons";
import { ContactForm } from "@/components/forms/ContactForm";
import { Band, CtaBand, Masthead } from "@/components/site/kit";
import { LabeledBlocks } from "@/components/site/layouts";
import { Button } from "@/components/ui/Button";
import { cta } from "@/lib/cta";
import { getSiteSettings } from "@/lib/cms";
import { img } from "@/lib/images";
import { seoTitle } from "@/lib/brand";

export function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return withDefaultShareImages(metadata, parent);
}

const metadata: Metadata = {
  title: seoTitle("Contact"),
  description:
    "Get in touch with Think Social Academy for partnerships, training, speaking, or general questions.",
  alternates: { canonical: "/contact" },
  openGraph: { url: "/contact" },
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const site = await getSiteSettings();
  // Email leads; the other channels follow as labeled rows. No icon squares.
  const channels = [
    {
      label: "Community",
      title: "Create your free account",
      href: cta.joinCommunity.href,
      body: "Join TSA for updates, learning experiences, and community access.",
    },
    {
      label: "Partners",
      title: "Partner with us",
      href: "/partnerships",
      body: "Sponsorship, training, events, and marketing simulations.",
    },
    {
      label: "Speaking",
      title: "Book a conversation",
      href: `mailto:${site.email}?subject=Speaking%20request`,
      body: "Workshops, panels, and guest sessions with TSA.",
    },
  ];
  return (
    <>
      <Masthead
        image={img.contactTalk}
        alt="Two people talking in the TSA space"
        title="Let’s talk."
        lede="Partnerships, training, speaking, or a quick question. Send a message and we will get back to you."
        actions={
          <>
            <Button href="#message">Send a message</Button>
            <a
              href={site.whatsappInvite}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-sm text-text-3 underline-offset-2 hover:underline"
            >
              {cta.whatsapp.communityLabel}
            </a>
          </>
        }
      />

      <Band id="message" tone="raised" className="scroll-mt-24">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:gap-16">
          <div className="min-w-0">
            <h2 className="max-w-2xl font-display display-2 text-balance text-text-1">Pick a channel that fits.</h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg sm:leading-8">
              Prefer email for formal requests. Create a free account for community access. The form
              for anything else.
            </p>

            {/* Email is the lead channel. */}
            <div className="mt-8 rule pt-7 sm:mt-12 sm:pt-9">
              <h3 className="font-display text-xl text-text-1">Email</h3>
              <a
                href={`mailto:${site.email}`}
                className="mt-2 inline-flex min-h-11 max-w-full items-center font-display text-xl tracking-tight text-text-1 [overflow-wrap:anywhere] sm:text-3xl lg:text-4xl underline-offset-4 transition-colors hover:text-accent hover:underline"
              >
                {site.email}
              </a>
              <p className="mt-3 max-w-prose text-base leading-relaxed text-text-2">
                Partnerships, program questions, and general enquiries.
              </p>
            </div>

            <LabeledBlocks
              className="mt-8 sm:mt-10"
              labelSize="text-xl"
              items={channels.map((item) => ({
                key: item.label,
                label: item.label,
                body: (
                  <>
                    <a
                      href={item.href}
                      className="group inline-flex min-h-11 items-center gap-2 font-display text-xl text-text-1 transition-colors hover:text-accent"
                    >
                      {item.title}
                      <ArrowRight className="h-4 w-4 text-accent transition-transform duration-[var(--dur-fast)] group-hover:translate-x-1" />
                    </a>
                    <p className="mt-1">{item.body}</p>
                  </>
                ),
              }))}
            />
          </div>

          <div className="lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-2xl border border-edge-subtle bg-canvas p-5 sm:rounded-3xl sm:p-8">
              <h2 className="font-display display-3 text-text-1">Send a message</h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-text-2">
                Tell us what you need. We route partnership, training, and speaking requests to the
                right inbox.
              </p>
              <div className="mt-8">
                <ContactForm defaultType={type} />
              </div>
            </div>
          </div>
        </div>
      </Band>

      <CtaBand
        title="Prefer WhatsApp?"
        actions={
          <Button href={site.whatsappInvite} target="_blank" rel="noreferrer" variant="light">
            {cta.whatsapp.updatesLabel}
            <ArrowUpRight className="h-4 w-4" />
          </Button>
        }
      />
    </>
  );
}
