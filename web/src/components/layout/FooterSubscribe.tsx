"use client";

import { usePathname } from "next/navigation";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { subscribeModule } from "@/lib/pages/chrome";

/**
 * The footer's opening row: heading and body on the left, the form on the
 * right. Hidden on /resources, which has its own subscribe block, so the
 * footer then opens on the link columns.
 */
export function FooterSubscribe() {
  const pathname = usePathname();
  if (pathname === "/resources") return null;

  return (
    <div className="grid gap-8 border-b border-edge-subtle pb-12 sm:pb-16 lg:grid-cols-12 lg:items-end lg:gap-12 lg:pb-20">
      <div className="lg:col-span-6">
        <h2 className="font-display display-3 text-balance text-text-1">{subscribeModule.heading}</h2>
        <p className="mt-4 max-w-prose text-base leading-relaxed text-text-2 sm:mt-5">{subscribeModule.body}</p>
      </div>
      <div className="lg:col-span-6 xl:col-span-5 xl:col-start-8">
        <NewsletterForm
          id="footer-newsletter-email"
          buttonLabel={subscribeModule.button}
          successMessage={subscribeModule.success}
          privacy
        />
      </div>
    </div>
  );
}
