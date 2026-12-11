import { z } from "zod";
import { memberAuthHeaders } from "@/lib/auth/member";
import { getPayloadClient } from "@/lib/payload";
import { profileUpdateData } from "@/lib/member-profile";

/**
 * The learner profile keeps name, location and LinkedIn. Every key is
 * optional and only keys that are sent are changed, so an older client that
 * still sends skills or a headline cannot wipe fields it did not show.
 */
const schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  location: z.string().trim().max(120).optional(),
  linkedin: z.string().trim().url().max(300).optional().or(z.literal("")),
});

export async function PATCH(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return Response.json({ error: "Check your profile details and try again." }, { status: 400 });
    }
    const data = profileUpdateData(parsed.data);
    if (!Object.keys(data).length) {
      return Response.json({ error: "Nothing to save." }, { status: 400 });
    }

    const payload = await getPayloadClient();
    const { user } = await payload.auth({ headers: await memberAuthHeaders() });
    if (!user || user.collection !== "members") {
      return Response.json({ error: "Sign in to update your profile." }, { status: 401 });
    }

    await payload.update({ collection: "members", id: user.id, overrideAccess: true, data });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[member-profile]", error);
    return Response.json({ error: "Could not save profile." }, { status: 500 });
  }
}
