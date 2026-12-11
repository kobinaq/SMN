import { expect, test } from "@playwright/test";

const eventsPublished = process.env.NEXT_PUBLIC_EVENTS_ENABLED === "true";

const permanentRedirects: Array<[string, string]> = [
  ["/learn", "/programs"],
  ["/academy", "/programs"],
  ["/academy/old", "/programs"],
  ["/grow", "/resources"],
  ["/grow/templates", "/resources#tools"],
  ["/insights", "/resources"],
  ["/insights/example-article", "/resources/example-article"],
  ["/learn/courses", "/programs"],
  ["/learn/social-media-marketing-ai-programme", "/programs/cohorts/social-media-marketing"],
  ["/learn/one-on-one-training", "/programs/one-on-one"],
  ["/learn/organisational-training", "/programs/specialized-marketing-workshops"],
  ["/programs/social-media-marketing", "/programs/cohorts/social-media-marketing"],
  ["/programs/one-on-one-training", "/programs/one-on-one"],
  ["/programs/organisational-training", "/programs/specialized-marketing-workshops"],
  ["/programs/specialised-marketing-workshops", "/programs/specialized-marketing-workshops"],
  ["/connect", "/about"],
  ["/u/some-member", "/about"],
  ["/employers", "/partnerships"],
  ["/employers/post-a-job", "/partnerships"],
  ["/experience", "/programs"],
  ["/simulations", "/programs"],
  ["/community", "/resources#subscribe"],
  ["/partner", "/partnerships"],
  ["/careers", "/about"],
  ["/careers/jobs", "/about"],
  ["/careers/internships", "/about"],
  ["/mentors", "/about"],
  ["/connect/mentors", "/about"],
  ["/mentorship", "/about"],
  ["/mentorship/become-a-mentor", "/about"],
  ["/stories", "/about"],
  ["/learn/cohort", "/programs/cohorts/social-media-marketing"],
];

test.describe("marketing navigation and CTAs", () => {
  test("header keeps member sign in and does not offer Apply", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Apply now$/i })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /apply for the next cohort/i })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /member sign in/i }).first()).toHaveAttribute(
      "href",
      "/login",
    );
  });

  test("home hero uses the document CTAs", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("[data-hero]");
    await expect(hero.getByRole("heading", { level: 1 })).toContainText(/opportunity-ready/i);
    const ctas = hero.locator(".btn-row-mobile a");
    await expect(ctas).toHaveCount(2);
    await expect(ctas.nth(0)).toHaveText(/explore our programs/i);
    await expect(ctas.nth(0)).toHaveAttribute("href", "/programs");
    await expect(ctas.nth(1)).toHaveText(/discover tsa/i);
    await expect(ctas.nth(1)).toHaveAttribute("href", "/about");
  });

  test("home main has no em dash and no internship or hire copy", async ({ page }) => {
    await page.goto("/");
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/\u2014|&mdash;/);
    expect(text).not.toMatch(/internship/i);
    expect(text).not.toMatch(/\bhire\b/i);
  });

  test.describe("home at 390px", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("does not overflow horizontally", async ({ page }) => {
      await page.goto("/");
      const overflowed = await page.evaluate(() => {
        const doc = document.documentElement;
        return doc.scrollWidth > doc.clientWidth + 1;
      });
      expect(overflowed).toBe(false);
    });
  });

  test("nav shows Home, About, Programs, Resources, Partnerships", async ({ page }) => {
    await page.goto("/");
    const primary = page.getByRole("navigation", { name: "Primary" });
    for (const label of ["Home", "About", "Programs", "Resources", "Partnerships"]) {
      await expect(primary.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await expect(primary.getByRole("link", { name: "Agency", exact: true })).toHaveCount(0);
    await expect(primary.getByRole("link", { name: "Learn", exact: true })).toHaveCount(0);
  });

  test("footer includes the document links, subscribe module, and legal pages", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Privacy", exact: true })).toBeVisible();
    await expect(footer.getByRole("link", { name: "Terms", exact: true })).toBeVisible();
    await expect(footer.getByRole("link", { name: "Programs", exact: true })).toHaveAttribute(
      "href",
      "/programs",
    );
    await expect(footer.getByRole("link", { name: "Resources", exact: true })).toHaveAttribute(
      "href",
      "/resources",
    );
    await expect(footer.getByRole("link", { name: "Partnerships", exact: true })).toHaveAttribute(
      "href",
      "/partnerships",
    );
    // Events stays hidden until it is published.
    await expect(footer.getByRole("link", { name: "Events", exact: true })).toHaveCount(0);
    await expect(footer.locator('a[href^="/connect"], a[href^="/u/"], a[href^="/events"]')).toHaveCount(0);
    await expect(footer.getByRole("link", { name: "Cohorts", exact: true })).toHaveAttribute("href", "/programs/cohorts");
    await expect(footer.getByRole("link", { name: "One-on-One", exact: true })).toHaveAttribute(
      "href",
      "/programs/one-on-one",
    );
    await expect(footer.getByRole("link", { name: "Specialized Marketing Workshops", exact: true })).toHaveAttribute(
      "href",
      "/programs/specialized-marketing-workshops",
    );
    await expect(footer.getByRole("link", { name: "Careers", exact: true })).toHaveCount(0);
    await expect(footer.getByRole("link", { name: "Mentors", exact: true })).toHaveCount(0);
    await expect(footer.getByRole("link", { name: "Contact", exact: true })).toHaveAttribute(
      "href",
      "/contact",
    );
    await expect(footer.getByRole("link", { name: "Member sign in", exact: true })).toHaveAttribute(
      "href",
      "/login",
    );
    await expect(footer.getByRole("button", { name: "Join the TSA community" })).toBeVisible();
    await expect(footer.getByRole("link", { name: "Agency", exact: true })).toHaveCount(0);
  });

  test("program page does not publish unconfirmed fees or duration", async ({ page }) => {
    await page.goto("/programs/cohorts/social-media-marketing");
    await expect(page.getByText(/250,?000/)).toHaveCount(0);
    await expect(page.getByText(/4 weeks/i)).toHaveCount(0);
    await expect(page.getByText(/8 weeks/i)).toHaveCount(0);
    await expect(page.getByText(/Contact TSA for current fees/i)).toHaveCount(0);
  });

  test("community entry is the subscribe form, and /connect and /u/ are retired", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Join the TSA community" }).first()).toBeVisible();
    await page.goto("/connect");
    await expect(page).toHaveURL(/\/about$/);
    await page.goto("/u/some-member");
    await expect(page).toHaveURL(/\/about$/);
  });

  test("new program routes return 200 and never show a payment button", async ({ page, request }) => {
    for (const path of [
      "/programs",
      "/programs/cohorts",
      "/programs/cohorts/social-media-marketing",
      "/programs/one-on-one",
      "/programs/specialized-marketing-workshops",
    ]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(200);
      await page.goto(path);
      await expect(page.getByRole("button", { name: /\b(pay|buy|checkout|purchase|enroll)/i }), path).toHaveCount(0);
      await expect(page.getByRole("link", { name: /\b(pay|buy|checkout|purchase|enroll)/i }), path).toHaveCount(0);
    }
    expect((await request.get("/programs/cohorts/no-such-course", { maxRedirects: 0 })).status()).toBe(404);
  });

  test("workshops page offers Contact sales and the course page shows when the next cohort is announced", async ({
    page,
  }) => {
    await page.goto("/programs/specialized-marketing-workshops");
    await expect(page.getByRole("heading", { level: 1, name: /specialized marketing workshops/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Contact sales" })).toBeVisible();
    await page.goto("/programs/cohorts/social-media-marketing");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Next cohort/i).first()).toBeVisible();
  });

  test("navigation progress bar appears on internal link click", async ({ page }) => {
    await page.goto("/");
    // The click listener sets this once attached; clicking earlier can race hydration.
    await page.waitForSelector("html[data-navigation-ready]", { state: "attached" });
    const progressAppeared = page.waitForSelector("[data-navigation-progress]", {
      state: "attached",
      timeout: 5000,
    });
    await page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Programs", exact: true })
      .click();
    await progressAppeared;
  });

  test("navigation progress completes and disappears on a query-only link", async ({ page }) => {
    test.skip(!eventsPublished, "Query filters for this check live on /events, which 404s until Events is published.");
    await page.goto("/events");
    await page.waitForSelector("html[data-navigation-ready]", { state: "attached" });
    const progress = page.locator("[data-navigation-progress]");
    await expect(progress).toHaveCount(0);

    // Install the watcher and wait until it is armed before clicking, so a
    // fast query-only soft nav cannot finish before observation starts.
    await page.evaluate(() => {
      const w = window as Window & {
        __navProgressSeen?: Promise<boolean>;
        __navProgressArmed?: boolean;
      };
      w.__navProgressArmed = false;
      w.__navProgressSeen = new Promise<boolean>((resolve) => {
        const done = (value: boolean) => {
          observer.disconnect();
          window.clearTimeout(timeout);
          resolve(value);
        };
        if (document.querySelector("[data-navigation-progress]")) {
          w.__navProgressArmed = true;
          resolve(true);
          return;
        }
        const observer = new MutationObserver(() => {
          if (document.querySelector("[data-navigation-progress]")) done(true);
        });
        observer.observe(document.body, { childList: true, subtree: true });
        const timeout = window.setTimeout(() => done(false), 8000);
        w.__navProgressArmed = true;
      });
    });
    await page.waitForFunction(() => {
      return Boolean((window as Window & { __navProgressArmed?: boolean }).__navProgressArmed);
    });

    await page.locator('a[href="/events?type=Workshop"]').click();
    expect(
      await page.evaluate(() => (window as Window & { __navProgressSeen?: Promise<boolean> }).__navProgressSeen),
    ).toBe(true);
    await page.waitForURL(/[?&]type=Workshop/);
    await expect(progress).toHaveCount(0, { timeout: 5000 });
  });

  test("navigation progress does not start on a same-URL click", async ({ page }) => {
    test.skip(!eventsPublished, "Query filters for this check live on /events, which 404s until Events is published.");
    await page.goto("/events?type=Workshop");
    const current = page.locator('a[href="/events?type=Workshop"]');
    await page.waitForSelector("html[data-navigation-ready]", { state: "attached" });

    // Count full document loads so a reload cannot hide the bar check below
    // (a reload would also wipe the window flags and make the test pass falsely).
    let documentLoads = 0;
    page.on("load", () => {
      documentLoads += 1;
    });

    await page.evaluate(() => {
      const w = window as Window & {
        __sameUrlProgressSeen?: boolean;
        __sameUrlObserver?: MutationObserver;
        __sameUrlNoReload?: boolean;
      };
      w.__sameUrlNoReload = true;
      w.__sameUrlProgressSeen = false;
      w.__sameUrlObserver?.disconnect();
      w.__sameUrlObserver = new MutationObserver(() => {
        if (document.querySelector("[data-navigation-progress]")) {
          w.__sameUrlProgressSeen = true;
        }
      });
      w.__sameUrlObserver.observe(document.body, { childList: true, subtree: true });
    });

    await current.click();
    await expect(page).toHaveURL(/[?&]type=Workshop/);
    await page.evaluate(() => new Promise<void>((resolve) => window.setTimeout(resolve, 300)));

    const { appeared, sameDocument } = await page.evaluate(() => {
      const w = window as Window & {
        __sameUrlProgressSeen?: boolean;
        __sameUrlObserver?: MutationObserver;
        __sameUrlNoReload?: boolean;
      };
      w.__sameUrlObserver?.disconnect();
      return {
        appeared: Boolean(w.__sameUrlProgressSeen),
        sameDocument: w.__sameUrlNoReload === true,
      };
    });
    expect(sameDocument, "same-URL click must not trigger a full reload").toBe(true);
    expect(documentLoads).toBe(0);
    expect(appeared).toBe(false);
    await expect(page.locator("[data-navigation-progress]")).toHaveCount(0);
  });

  test("header member sign in still links to login", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /member sign in/i }).first()).toHaveAttribute(
      "href",
      "/login",
    );
  });

  test("contact WhatsApp CTA is a text link", async ({ page }) => {
    await page.goto("/contact");
    const contactWa = page.getByRole("link", { name: /also get tsa updates on whatsapp/i });
    await expect(contactWa.first()).toBeVisible();
    await expect(contactWa.first()).toHaveAttribute("href", /whatsapp/i);
  });

  test("main public pages do not render em dashes", async ({ page }) => {
    for (const path of ["/", "/about", "/programs", "/resources", "/partnerships", "/contact", "/programs/cohorts", "/programs/one-on-one"]) {
      await page.goto(path);
      const text = await page.locator("main").innerText();
      expect(text, path).not.toMatch(/\u2014|&mdash;/);
    }
  });

  test("public and auth titles use the Think Social Academy suffix", async ({ page }) => {
    await page.goto("/contact");
    await expect(page).toHaveTitle(/Contact \| Think Social Academy/);
    await page.goto("/login");
    await expect(page).toHaveTitle(/Sign in \| Think Social Academy/);
    await page.goto("/signup");
    await expect(page).toHaveTitle(/Create account \| Think Social Academy/);
  });

  test("public mentor URLs redirect to about", async ({ page }) => {
    await page.goto("/connect/mentors");
    await expect(page).toHaveURL(/\/about$/);
    const primary = page.getByRole("navigation", { name: "Primary" });
    await expect(primary.getByRole("link", { name: "Mentors", exact: true })).toHaveCount(0);
  });

  test("application page explains next steps before payment", async ({ page }) => {
    await page.goto("/apply");
    await expect(page.getByRole("heading", { name: /apply to the/i })).toBeVisible();
    await expect(page.getByText(/What happens next/i)).toBeVisible();
    await expect(page.getByText(/confirm the fee and how to pay/i).first()).toBeVisible();
    await expect(page.getByLabel(/full name/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /submit application/i })).toBeVisible();
    // Start date copy reads as a sentence whether or not a date is confirmed.
    const mainText = await page.locator("main").innerText();
    expect(mainText).not.toMatch(/Next intake Next/i);
    expect(mainText).toMatch(/Next intake [^.\n]+\.|Next cohort dates coming soon\./);
  });

  test("partnerships page has no public hire or job CTAs", async ({ page }) => {
    await page.goto("/partnerships");
    await expect(page.getByRole("link", { name: /hire tsa talent/i })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^post a job$/i })).toHaveCount(0);
    await expect(page.getByRole("tab", { name: /request an intern/i })).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 1, name: "Building opportunities through collaboration." }),
    ).toBeVisible();
  });

  test("retired careers and stories URLs land on about", async ({ page }) => {
    await page.goto("/careers");
    await expect(page).toHaveURL(/\/about$/);
    await page.goto("/stories");
    await expect(page).toHaveURL(/\/about$/);
  });

  test("unpublished Events routes are a real 404, not a redirect, and show no registration CTA", async ({
    request,
  }) => {
    test.skip(eventsPublished, "Events is published in this run; the 404 gate is off.");
    for (const path of ["/events", "/events/no-such-event", "/events/demo-marketing-meetup"]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(404);
      expect(res.headers().location, path).toBeFalsy();
      const body = await res.text();
      // The route-group 404 says "This page isn't here"; the global 404 says "Page not found".
      expect(body, path).toMatch(/page not found|isn.t here|error 404/i);
      expect(body, path).not.toMatch(/pay\s*(&|and)?\s*register/i);
    }
  });

  test("published Events listing is reachable", async ({ request }) => {
    test.skip(!eventsPublished, "Events is unpublished in this run.");
    const res = await request.get("/events", { maxRedirects: 0 });
    expect(res.status()).toBe(200);
  });

  test("old public URLs return 308 to final targets in one hop", async ({ request }) => {
    for (const [from, to] of permanentRedirects) {
      const res = await request.get(from, { maxRedirects: 0 });
      expect(res.status(), from).toBe(308);
      const location = res.headers().location ?? "";
      const expectedPath = to.split("#")[0];
      expect(location.startsWith(expectedPath) || location.endsWith(expectedPath), `${from} -> ${location}`).toBe(
        true,
      );
      if (to.includes("#")) {
        const hash = to.slice(to.indexOf("#"));
        expect(location.includes(hash) || location.includes(encodeURIComponent(hash)), `${from} hash`).toBe(
          true,
        );
      }
    }
  });

  test("seo routes respond", async ({ page, request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    const sitemapBody = await sitemap.text();
    expect(sitemapBody).toContain("/programs</loc>");
    expect(sitemapBody).toContain("/programs/cohorts</loc>");
    expect(sitemapBody).toContain("/programs/cohorts/social-media-marketing</loc>");
    expect(sitemapBody).toContain("/programs/one-on-one</loc>");
    expect(sitemapBody).toContain("/programs/specialized-marketing-workshops</loc>");
    expect(sitemapBody).not.toContain("/programs/social-media-marketing</loc>");
    expect(sitemapBody).not.toContain("/programs/one-on-one-training");
    expect(sitemapBody).not.toContain("/programs/organisational-training");
    expect(sitemapBody).not.toContain("/connect");
    expect(sitemapBody).not.toContain("/events");
    expect(sitemapBody, "/apply is not listed in the sitemap").not.toContain("/apply</loc>");
    const applyHtml = await (await request.get("/apply")).text();
    expect(applyHtml, "/apply is noindexed").toMatch(
      /<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex|<meta[^>]*content=["'][^"']*noindex[^"']*["'][^>]*name=["']robots["']/i,
    );
    expect(sitemapBody).toContain("/resources</loc>");
    expect(sitemapBody).toContain("/partnerships</loc>");
    expect(sitemapBody).not.toContain("/connect/mentors");
    expect(sitemapBody).not.toContain("/careers");
    expect(sitemapBody).not.toContain("/agency");
    expect(sitemapBody).not.toContain("/learn</loc>");
    expect(sitemapBody).not.toContain("/grow</loc>");
    expect(sitemapBody).not.toContain("/employers");
    expect(sitemapBody).not.toContain("/mentorship");
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBeTruthy();
    const body = await robots.text();
    expect(body).toContain("sitemap");
    expect(body).toMatch(/disallow: \/staff/i);
    await page.goto("/");
    await expect(page.locator('script[type="application/ld+json"]').first()).toHaveCount(1);
  });

  test.describe("mobile menu at 390px", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("opens a full-height panel with visible links", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: /open menu/i }).click();
      const panel = page.locator('[role="dialog"][aria-label="Mobile menu"]');
      await expect(panel).toBeVisible();
      await expect(panel).not.toHaveAttribute("aria-hidden", "true");
      const box = await panel.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThan(200);
      await expect(panel.getByRole("navigation", { name: "Mobile" }).getByRole("link").first()).toBeVisible();
      await expect(panel.getByRole("link", { name: "Programs", exact: true })).toBeVisible();
      await expect(panel.getByRole("link", { name: "Agency", exact: true })).toHaveCount(0);
    });

    test("Esc closes the menu and returns focus to the toggle", async ({ page }) => {
      await page.goto("/");
      const toggle = page.getByRole("button", { name: /open menu/i });
      await toggle.click();
      const panel = page.locator('[role="dialog"][aria-label="Mobile menu"]');
      await expect(panel).toBeVisible();
      await expect(panel).not.toHaveAttribute("aria-hidden", "true");
      await page.keyboard.press("Escape");
      // Closed panel stays mounted (portal) with opacity-0; Playwright still
      // counts a layout box as "visible", so assert inert/aria-hidden instead.
      await expect(panel).toHaveAttribute("aria-hidden", "true");
      await expect(panel).toHaveAttribute("inert", "");
      await expect(panel).toHaveClass(/opacity-0/);
      await expect(toggle).toBeFocused();
    });

    test("keeps Tab focus inside the open menu", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: /open menu/i }).click();
      const panel = page.locator('[role="dialog"][aria-label="Mobile menu"]');
      await expect(panel).toBeVisible();
      const focusable = panel.locator(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const count = await focusable.count();
      expect(count).toBeGreaterThan(1);
      for (let i = 0; i < count + 2; i += 1) {
        await page.keyboard.press("Tab");
        expect(
          await page.evaluate(() => {
            const dialog = document.querySelector('[role="dialog"][aria-label="Mobile menu"]');
            return Boolean(dialog && dialog.contains(document.activeElement));
          }),
        ).toBe(true);
      }
    });

    test("mobile menu does not list the retired Learn or Connect items", async ({ page }) => {
      await page.goto("/about");
      await page.getByRole("button", { name: /open menu/i }).click();
      const panel = page.locator('[role="dialog"][aria-label="Mobile menu"]');
      await expect(panel.getByRole("link", { name: "Programs", exact: true })).toBeVisible();
      await expect(panel.getByRole("link", { name: "Learn", exact: true })).toHaveCount(0);
      await expect(panel.getByRole("link", { name: "Connect", exact: true })).toHaveCount(0);
    });

    test("Close menu button closes the panel and returns focus to the toggle", async ({
      page,
    }) => {
      await page.goto("/");
      const toggle = page.getByRole("button", { name: /open menu/i });
      await toggle.click();
      const panel = page.locator('[role="dialog"][aria-label="Mobile menu"]');
      await expect(panel).not.toHaveAttribute("aria-hidden", "true");
      const close = panel.getByRole("button", { name: "Close menu" });
      await expect(close).toBeVisible();
      const box = await close.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      await close.click();
      await expect(panel).toHaveAttribute("aria-hidden", "true");
      await expect(panel).toHaveAttribute("inert", "");
      await expect(toggle).toBeFocused();
    });

    test("contact falls back when ?type=Job%20posting and hides retired options", async ({
      page,
    }) => {
      await page.goto("/contact?type=Job%20posting");
      // Custom Select keeps a hidden native <select> for form/value checks.
      const native = page.locator("#contact-type-native");
      await expect(native).toHaveValue("");
      const options = await native.locator("option").allTextContents();
      expect(options.join("\n")).not.toMatch(/Talent request|Intern request|Job posting/i);
      expect(options).toContain("General enquiry");
      // Trigger shows the blank placeholder, not a retired type.
      await expect(page.locator("#contact-type")).toHaveText(/enquiry type/i);
    });
  });

  test("about, program and event pages inherit a working default share image", async ({ request }) => {
    async function assertShareImage(path: string) {
      const res = await request.get(path);
      // Detail pages may 404 when the demo slug is unpublished; metadata and
      // inherited opengraph-image still render on the response HTML.
      expect(res.status(), `${path} should not 5xx`).toBeLessThan(500);
      const html = await res.text();
      expect(html, `${path} must not hardcode unhashed /opengraph-image`).not.toMatch(
        /(?:property=["']og:image["']|name=["']twitter:image["'])[^>]*content=["'][^"']*\/opengraph-image(?:\?|["'])/i,
      );

      const ogMatch =
        html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ||
        html.match(/content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
      expect(ogMatch?.[1], `${path} should expose og:image`).toBeTruthy();
      const ogUrl = ogMatch![1];
      // Default share art is the hashed opengraph-image route, not a CMS upload.
      expect(ogUrl).toMatch(/opengraph-image-/);
      // Absolute og:image uses the site metadataBase (e.g. 127.0.0.1:3000), which
      // is not the Playwright test server. Request pathname+search on baseURL.
      const ogPath = (() => {
        try {
          const parsed = new URL(ogUrl);
          return `${parsed.pathname}${parsed.search}`;
        } catch {
          return ogUrl.startsWith("/") ? ogUrl : `/${ogUrl}`;
        }
      })();

      const widthMatch =
        html.match(/property=["']og:image:width["'][^>]*content=["'](\d+)["']/i) ||
        html.match(/content=["'](\d+)["'][^>]*property=["']og:image:width["']/i);
      const heightMatch =
        html.match(/property=["']og:image:height["'][^>]*content=["'](\d+)["']/i) ||
        html.match(/content=["'](\d+)["'][^>]*property=["']og:image:height["']/i);
      expect(widthMatch?.[1]).toBe("1200");
      expect(heightMatch?.[1]).toBe("630");

      const imageRes = await request.get(ogPath);
      expect(imageRes.ok(), `og:image for ${path} should be 200 (${ogPath})`).toBeTruthy();
      expect(imageRes.headers()["content-type"] || "").toMatch(/image\/png/i);
      const buf = Buffer.from(await imageRes.body());
      expect(buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBeTruthy();
      // IHDR width/height are big-endian at bytes 16-23 of a PNG.
      expect(buf.readUInt32BE(16)).toBe(1200);
      expect(buf.readUInt32BE(20)).toBe(630);
    }

    await assertShareImage("/about");
    await assertShareImage("/programs/cohorts");
    if (eventsPublished) await assertShareImage("/events/demo-marketing-meetup");
  });
});
