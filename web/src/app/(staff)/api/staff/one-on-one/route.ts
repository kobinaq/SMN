import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPayloadClient } from "@/lib/payload";
import { staffAuthHeaders } from "@/lib/auth/staff";
import { canStaff } from "@/lib/staff-permissions";
import { cedisToPesewas } from "@/lib/staff/money";

/** The two One-on-One fields staff edit: the price (typed in cedis) and what's included. */
const schema = z.object({
  priceCedis: z.union([z.string(), z.number(), z.null()]),
  included: z.array(z.string()).max(30),
});

export async function POST(request: Request) {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: await staffAuthHeaders(request) });
  if (!user || user.collection !== "users") return Response.json({ error: "Staff sign-in required." }, { status: 401 });
  if (!canStaff(user as never, "content", "learning")) {
    return Response.json({ error: "You do not have permission to change this." }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid One-on-One details." }, { status: 400 });
  const price = cedisToPesewas(parsed.data.priceCedis);
  if (!price.ok) return Response.json({ error: price.error }, { status: 400 });
  const included = parsed.data.included.map((item) => item.trim()).filter(Boolean).map((item) => ({ item }));

  try {
    await payload.updateGlobal({
      slug: "one-on-one",
      data: { price: price.value, included } as never,
      overrideAccess: false,
      user,
    });
    revalidatePath("/programs", "layout");
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[staff-one-on-one]", error);
    return Response.json({ error: "Unable to save One-on-One." }, { status: 500 });
  }
}
