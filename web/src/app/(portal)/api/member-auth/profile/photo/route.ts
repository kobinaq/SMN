import { memberAuthHeaders } from "@/lib/auth/member";
import { getPayloadClient } from "@/lib/payload";
import { profilePhotoProblem } from "@/lib/member-profile";

type Payload = Awaited<ReturnType<typeof getPayloadClient>>;

async function currentMember(payload: Payload) {
  const { user } = await payload.auth({ headers: await memberAuthHeaders() });
  return user && user.collection === "members" ? user : null;
}

function avatarId(value: unknown): string | number | null {
  if (typeof value === "string" || typeof value === "number") return value;
  if (value && typeof value === "object" && "id" in value) return (value as { id: string | number }).id;
  return null;
}

const PHOTO_ALT = "Profile photo";

/**
 * Remove the learner's previous photo file so an old picture does not linger
 * in storage. Only files this route made are removed, never a shared library
 * image that staff may have picked.
 */
async function removeOldPhoto(payload: Payload, id: string | number | null) {
  if (id == null) return;
  try {
    const media = await payload.findByID({ collection: "media", id, depth: 0, overrideAccess: true });
    if ((media as { alt?: string | null }).alt !== PHOTO_ALT) return;
    // Never remove a file that any member still uses as their photo.
    const stillUsed = await payload.count({ collection: "members", overrideAccess: true, where: { avatar: { equals: id } } });
    if (stillUsed.totalDocs > 0) return;
    await payload.delete({ collection: "media", id, overrideAccess: true });
  } catch (error) {
    console.error("[member-photo] old photo not removed", error);
  }
}

/** Upload or replace the learner's profile photo. */
export async function POST(request: Request) {
  try {
    const payload = await getPayloadClient();
    const member = await currentMember(payload);
    if (!member) return Response.json({ error: "Sign in to change your photo." }, { status: 401 });

    const form = await request.formData().catch(() => null);
    const file = form?.get("photo");
    if (!(file instanceof File)) return Response.json({ error: "Choose a photo first." }, { status: 400 });
    const problem = profilePhotoProblem(file);
    if (problem) return Response.json({ error: problem }, { status: 400 });

    const previous = avatarId((member as { avatar?: unknown }).avatar);
    const media = await payload.create({
      collection: "media",
      overrideAccess: true,
      data: { alt: PHOTO_ALT },
      file: {
        data: Buffer.from(await file.arrayBuffer()),
        mimetype: file.type,
        name: file.name || "profile-photo",
        size: file.size,
      },
    });
    await payload.update({ collection: "members", id: member.id, overrideAccess: true, data: { avatar: media.id } });
    if (previous != null && String(previous) !== String(media.id)) await removeOldPhoto(payload, previous);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[member-photo]", error);
    return Response.json({ error: "Could not save your photo." }, { status: 500 });
  }
}

/** Remove the learner's profile photo. */
export async function DELETE() {
  try {
    const payload = await getPayloadClient();
    const member = await currentMember(payload);
    if (!member) return Response.json({ error: "Sign in to change your photo." }, { status: 401 });
    const previous = avatarId((member as { avatar?: unknown }).avatar);
    await payload.update({ collection: "members", id: member.id, overrideAccess: true, data: { avatar: null } });
    await removeOldPhoto(payload, previous);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[member-photo]", error);
    return Response.json({ error: "Could not remove your photo." }, { status: 500 });
  }
}
