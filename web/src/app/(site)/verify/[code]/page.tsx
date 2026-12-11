import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { getVerifiedCertificate } from "@/lib/certificates";
import { site } from "@/lib/site";
import { seoTitle } from "@/lib/brand";

export const metadata: Metadata = {
  title: seoTitle("Verify certificate"),
  description: `Confirm a ${site.name} certificate with its credential code.`,
  robots: { index: false, follow: false },
};

function formatDate(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(
    new Date(value),
  );
}

function decodeCredentialCode(code: string) {
  try {
    return decodeURIComponent(code);
  } catch {
    return null;
  }
}

export default async function VerifyCertificatePage(props: { params: Promise<{ code: string }> }) {
  const { code } = await props.params;
  const decoded = decodeCredentialCode(code);
  if (decoded == null) notFound();
  const certificate = await getVerifiedCertificate(decoded);
  if (!certificate) notFound();

  const revoked = certificate.status === "revoked";
  const expired = !revoked && certificate.expired;
  const warn = revoked || expired;

  return (
    <div className="bg-canvas pt-[calc(5.5rem+env(safe-area-inset-top))] sm:pt-28">
      <div className="container-wide py-12 sm:py-16 md:py-20">
        <Link href="/" className="text-sm text-text-3 transition hover:text-text-1">
          {certificate.issuer}
        </Link>

        <article className="relative mx-auto mt-8 max-w-2xl overflow-hidden border border-edge-subtle bg-raised">
          <div className={`absolute inset-x-0 top-0 h-1 ${warn ? "bg-danger" : "bg-ai"}`} />
          <div className="px-6 py-10 sm:px-12 sm:py-14">
            <div
              role="status"
              className={`flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-sm ${
                warn ? "border-danger/30 bg-danger-bg text-danger" : "border-ai/30 bg-ai/10 text-ai"
              }`}
            >
              <span className="font-display text-base">{revoked ? "Revoked" : expired ? "Expired" : "Valid"}</span>
              <span className="text-text-2">
                {revoked
                  ? `${certificate.issuer} revoked this certificate${
                      certificate.revokedAt ? ` on ${formatDate(certificate.revokedAt)}` : ""
                    }. It is no longer valid.`
                  : expired
                    ? `${certificate.issuer} issued this certificate. It expired on ${formatDate(certificate.expiresAt)}.`
                    : `${certificate.issuer} issued this certificate and it is valid.`}
              </span>
            </div>

            <h1 className="mt-10 font-display text-4xl leading-[1.05] text-text-1 sm:text-5xl md:text-6xl">
              {certificate.memberName}
            </h1>
            <p className="mt-6 text-sm text-text-3">completed</p>
            <p className="mt-2 font-display display-3 text-text-1">{certificate.title}</p>
            <p className="mt-2 text-sm text-text-3">{certificate.programName}</p>

            {certificate.summary ? (
              <p className="mt-6 max-w-xl text-sm leading-relaxed text-text-2">{certificate.summary}</p>
            ) : null}

            <dl className="mt-10 grid gap-6 border-t border-edge-subtle pt-8 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-text-3">Issued by</dt>
                <dd className="mt-1 text-sm text-text-1">{certificate.issuer}</dd>
              </div>
              <div>
                <dt className="text-sm text-text-3">Issue date</dt>
                <dd className="mt-1 text-sm text-text-1">{formatDate(certificate.issuedAt)}</dd>
              </div>
              <div>
                <dt className="text-sm text-text-3">Certificate code</dt>
                <dd className="mt-1 font-mono text-sm text-text-1">{certificate.credentialCode}</dd>
              </div>
              {certificate.expiresAt ? (
                <div>
                  <dt className="text-sm text-text-3">Expires</dt>
                  <dd className="mt-1 text-sm text-text-1">{formatDate(certificate.expiresAt)}</dd>
                </div>
              ) : null}
            </dl>

            {certificate.skills.length ? (
              <ul className="mt-8 flex flex-wrap gap-2" aria-label="Skills">
                {certificate.skills.map((skill) => (
                  <li key={skill} className="rounded-full border border-edge-subtle px-3 py-1 text-xs text-text-3">
                    {skill}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="btn-row-mobile mt-10">
              {certificate.pdfUrl && !revoked ? (
                <Button href={certificate.pdfUrl} target="_blank" rel="noreferrer">
                  View PDF
                </Button>
              ) : null}
              <Button href="/programs" variant="secondary">
                Explore our programs
              </Button>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
