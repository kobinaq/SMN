import { APIError, type CollectionBeforeValidateHook, type CollectionConfig } from "payload";
import { validatePaymentLinks } from "@/lib/payments/links";
import { canStaff } from "@/lib/staff-permissions";

const staffOnly = ({ req }: { req: { user?: { collection?: string } | null } }) =>
  req.user?.collection === "users";

// Only support and super-admin record that a refund was handled.
const handledAccess = {
  create: ({ req }: { req: { user?: unknown } }) => canStaff(req.user as never, "support"),
  update: ({ req }: { req: { user?: unknown } }) => canStaff(req.user as never, "support"),
};

const checkLinks: CollectionBeforeValidateHook = ({ data, originalDoc }) => {
  if (!data) return data;
  const result = validatePaymentLinks({ ...(originalDoc ?? {}), ...data });
  if (result !== true) throw new APIError(result, 400, undefined, true);
  return data;
};

export const Payments: CollectionConfig = {
  slug: "payments",
  admin: {
    useAsTitle: "paystackReference",
    defaultColumns: ["kind", "status", "amount", "currency", "paystackReference", "updatedAt"],
    group: "Commerce",
  },
  access: {
    admin: staffOnly,
    read: ({ req }) =>
      req.user?.collection === "users"
        ? true
        : req.user?.collection === "members"
          ? { member: { equals: req.user.id } }
          : false,
    create: staffOnly,
    update: staffOnly,
    delete: staffOnly,
  },
  hooks: { beforeValidate: [checkLinks] },
  fields: [
    {
      name: "kind",
      type: "select",
      required: true,
      options: [
        { label: "Event", value: "event" },
        { label: "Course", value: "course" },
        { label: "Cohort", value: "cohort" },
        { label: "One-on-One", value: "one-on-one" },
      ],
    },
    { name: "member", type: "relationship", relationTo: "members", required: true, maxDepth: 1 },
    { name: "amount", type: "number", required: true, min: 0, admin: { description: "Amount in minor units (e.g. pesewas)." } },
    { name: "currency", type: "text", required: true, defaultValue: "GHS" },
    {
      name: "status",
      type: "select",
      required: true,
      defaultValue: "initialized",
      options: [
        { label: "Initialized", value: "initialized" },
        { label: "Success", value: "success" },
        { label: "Failed", value: "failed" },
        { label: "Needs refund", value: "needs_refund" },
        { label: "Refunded", value: "refunded" },
      ],
    },
    { name: "paystackReference", type: "text", required: true, unique: true, index: true },
    { name: "paystackAccessCode", type: "text" },
    { name: "event", type: "relationship", relationTo: "events", maxDepth: 0 },
    { name: "course", type: "relationship", relationTo: "lms-courses", maxDepth: 0 },
    { name: "catalogueCourse", type: "relationship", relationTo: "courses", maxDepth: 0, admin: { hidden: true } },
    { name: "cohort", type: "relationship", relationTo: "cohorts", maxDepth: 0, index: true },
    { name: "application", type: "relationship", relationTo: "cohort-applications", maxDepth: 0 },
    { name: "enrollment", type: "relationship", relationTo: "enrollments", maxDepth: 0 },
    { name: "eventRegistration", type: "relationship", relationTo: "event-registrations" as "events", maxDepth: 0 },
    { name: "metadata", type: "json" },
    {
      name: "handledAt",
      type: "date",
      access: handledAccess,
      admin: { description: "When staff marked this needs_refund payment handled. Not a refund." },
    },
    { name: "handledBy", type: "relationship", relationTo: "users", maxDepth: 0, access: handledAccess },
    { name: "handledNote", type: "textarea", access: handledAccess },
  ],
};
