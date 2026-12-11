import { beforeEach, describe, expect, it, vi } from "vitest";

let outsideRequest = false;
const revalidatePath = vi.fn((_path: string) => {
  if (outsideRequest) throw new Error("Invariant: static generation store missing");
});
vi.mock("next/cache", () => ({ revalidatePath }));

const { pageSlugToRoute, revalidatePageRoutes } = await import("./revalidate");

beforeEach(() => {
  outsideRequest = false;
  revalidatePath.mockClear();
});

describe("pageSlugToRoute", () => {
  it.each([
    ["home", "/"],
    ["about", "/about"],
    ["programs", "/programs"],
    ["cohorts", "/programs/cohorts"],
    ["contact", "/contact"],
  ])("%s -> %s", (slug, route) => expect(pageSlugToRoute(slug)).toBe(route));
});

describe("revalidatePageRoutes", () => {
  it("revalidates the route of a published page", async () => {
    await revalidatePageRoutes({ doc: { slug: "about", _status: "published" } });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith("/about");
  });

  it("revalidates home as the root", async () => {
    await revalidatePageRoutes({ doc: { slug: "home", _status: "published" } });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith("/");
  });

  it("revalidates on unpublish (published -> draft)", async () => {
    await revalidatePageRoutes({ doc: { slug: "about", _status: "draft" }, previousDoc: { slug: "about", _status: "published" } });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith("/about");
  });

  it("does nothing for a draft that was never published", async () => {
    await revalidatePageRoutes({ doc: { slug: "about", _status: "draft" }, previousDoc: { slug: "about", _status: "draft" } });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("revalidates both routes when a published page is renamed", async () => {
    await revalidatePageRoutes({ doc: { slug: "about-us", _status: "published" }, previousDoc: { slug: "about", _status: "published" } });
    expect(revalidatePath.mock.calls.map((c) => c[0]).sort()).toEqual(["/about", "/about-us"]);
  });

  it("does not throw outside a Next request context", async () => {
    outsideRequest = true;
    await expect(revalidatePageRoutes({ doc: { slug: "about", _status: "published" } })).resolves.toBeUndefined();
    expect(revalidatePath).toHaveBeenCalledOnce();
  });
});
