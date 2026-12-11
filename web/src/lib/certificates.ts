import type { MemberUser } from "@/lib/auth/member";
import { getPayloadClient } from "@/lib/payload";

type Relation<T> = T | string | number | null | undefined;
type MediaDoc = { url?: string | null; filename?: string | null };
type MemberDoc = { id: string | number; name?: string | null };
type CertificateDoc = {
  id: string | number;
  title: string;
  programName: string;
  programKey?: string | null;
  credentialCode: string;
  summary?: string | null;
  skills?: { skill?: string | null }[] | null;
  pdf?: Relation<MediaDoc>;
  member?: Relation<MemberDoc>;
  issuedAt?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
  status: "draft" | "valid" | "revoked";
  visibility: "private" | "public";
};

export type CertificateCard = {
  id: string | number;
  title: string;
  programName: string;
  credentialCode: string;
  summary: string;
  skills: string[];
  pdfUrl: string;
  issuedAt: string;
  expiresAt: string;
  status: "draft" | "valid" | "revoked";
  /** The public check page. Empty when the certificate is private, so there is nothing to share. */
  verifyUrl: string;
  shareable: boolean;
  /** Valid, but its expiry date has passed. */
  expired: boolean;
};

/** What the public check page shows. Name, program and dates only: no email, handle or contact. */
export type VerifiedCertificate = Omit<CertificateCard, "shareable"> & {
  memberName: string;
  revokedAt: string;
  issuer: string;
};

export const CERTIFICATE_ISSUER = "Think Social Academy";

function getMediaUrl(media: CertificateDoc["pdf"]) {
  return typeof media === "object" && media ? media.url || "" : "";
}

/** The learner's own name. Never falls back to their email. */
function getMemberName(member: CertificateDoc["member"]) {
  if (typeof member !== "object" || !member) return "Think Social Academy learner";
  return member.name?.trim() || "Think Social Academy learner";
}

function toCertificateCard(doc: CertificateDoc, now: Date = new Date()): CertificateCard {
  const code = doc.credentialCode.trim();
  const shareable = doc.visibility === "public" && (doc.status === "valid" || doc.status === "revoked");
  return {
    id: doc.id,
    title: doc.title,
    programName: doc.programName,
    credentialCode: code,
    summary: doc.summary || "",
    skills: (doc.skills || []).map((item) => item.skill?.trim()).filter(Boolean) as string[],
    pdfUrl: getMediaUrl(doc.pdf),
    issuedAt: doc.issuedAt || "",
    expiresAt: doc.expiresAt || "",
    status: doc.status,
    verifyUrl: shareable ? `/verify/${encodeURIComponent(code)}` : "",
    shareable,
    expired:
      doc.status === "valid" && Boolean(doc.expiresAt) && new Date(doc.expiresAt as string).getTime() < now.getTime(),
  };
}

export async function getMemberCertificates(member: MemberUser) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "certificates",
    depth: 2,
    limit: 100,
    sort: "-issuedAt",
    overrideAccess: true,
    // Drafts are not issued yet, so the learner does not see them.
    where: { and: [{ member: { equals: member.id } }, { status: { in: ["valid", "revoked"] } }] },
  });

  return result.docs.map((doc) => toCertificateCard(doc as CertificateDoc));
}

export async function getVerifiedCertificate(code: string): Promise<VerifiedCertificate | null> {
  const cleaned = code.trim().toUpperCase();
  if (!cleaned) return null;

  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "certificates",
    depth: 2,
    limit: 1,
    overrideAccess: true,
    where: {
      and: [
        { credentialCode: { equals: cleaned } },
        // Revoked certificates still answer, so an employer sees they are no longer valid.
        { status: { in: ["valid", "revoked"] } },
        { visibility: { equals: "public" } },
      ],
    },
  });
  const doc = result.docs[0] as CertificateDoc | undefined;
  if (!doc) return null;

  const card: Partial<CertificateCard> = toCertificateCard(doc);
  delete card.shareable;
  return {
    ...(card as Omit<CertificateCard, "shareable">),
    memberName: getMemberName(doc.member),
    revokedAt: doc.revokedAt || "",
    issuer: CERTIFICATE_ISSUER,
  };
}
