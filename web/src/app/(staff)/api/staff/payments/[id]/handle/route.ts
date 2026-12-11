import { getPayloadClient } from "@/lib/payload";
import { staffAuthHeaders } from "@/lib/auth/staff";
import { handleRefund } from "@/lib/payments/handle-refund";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: await staffAuthHeaders(request) });
  const { id } = await params;
  const access = { overrideAccess: false, user: user ?? undefined } as const;

  const result = await handleRefund(
    {
      staff: user ? { id: user.id, collection: user.collection, role: (user as { role?: string | null }).role } : null,
      findPayment: async (paymentId) => {
        try {
          return (await payload.findByID({ collection: "payments", id: paymentId, depth: 0, ...access })) as unknown as Record<string, unknown>;
        } catch {
          return null;
        }
      },
      // The where clause makes the write conditional, so two clicks cannot both succeed.
      markHandled: async (paymentId, data) => {
        const updated = await payload.update({
          collection: "payments",
          where: {
            and: [{ id: { equals: paymentId } }, { status: { equals: "needs_refund" } }, { handledAt: { exists: false } }],
          },
          data: { ...data, handledBy: Number(data.handledBy) },
          depth: 0,
          ...access,
        });
        return updated.docs.length > 0;
      },
      audit: async (event) => {
        await payload.create({
          collection: "audit-events",
          data: {
            actor: user!.id,
            action: event.action,
            entityType: "payments",
            entityId: event.entityId,
            reason: event.reason,
            before: event.before,
            after: event.after,
            visibility: "staff",
          },
          ...access,
        });
      },
    },
    id,
    await request.json().catch(() => null),
  );
  return Response.json(result.body, { status: result.status });
}
