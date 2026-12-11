import { beforeEach, describe, expect, it, vi } from "vitest";

const find = vi.fn();

vi.mock("@/lib/payload", () => ({
  getPayloadClient: vi.fn(async () => ({ find })),
}));

import { getVerifiedCertificate } from "@/lib/certificates";

describe("getVerifiedCertificate", () => {
  beforeEach(() => {
    find.mockReset();
    find.mockResolvedValue({ docs: [] });
  });

  it("normalizes mixed-case codes to uppercase before the equals query", async () => {
    await getVerifiedCertificate("  smn-abc123def45678  ");

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          and: [
            { credentialCode: { equals: "SMN-ABC123DEF45678" } },
            { status: { in: ["valid", "revoked"] } },
            { visibility: { equals: "public" } },
          ],
        },
      }),
    );
  });

  it("never shows an email or handle, only the learner's name", async () => {
    find.mockResolvedValueOnce({
      docs: [
        {
          id: 1,
          title: "Completion",
          programName: "Cohort",
          credentialCode: "SMN-1",
          status: "revoked",
          visibility: "public",
          revokedAt: "2026-02-01T00:00:00.000Z",
          member: { id: 9, name: "", email: "ama@example.com", handle: "ama" },
        },
      ],
    });
    const result = await getVerifiedCertificate("smn-1");
    expect(result?.memberName).toBe("Think Social Academy learner");
    expect(result?.status).toBe("revoked");
    expect(result?.issuer).toBe("Think Social Academy");
    expect(JSON.stringify(result)).not.toMatch(/ama@example\.com|"handle"/);
  });

  it("marks a valid certificate past its expiry date as expired", async () => {
    find.mockResolvedValueOnce({
      docs: [
        {
          id: 2,
          title: "Completion",
          programName: "Cohort",
          credentialCode: "SMN-2",
          status: "valid",
          visibility: "public",
          expiresAt: "2020-01-01T00:00:00.000Z",
          member: { id: 9, name: "Ama" },
        },
      ],
    });
    const result = await getVerifiedCertificate("smn-2");
    expect(result?.expired).toBe(true);
  });

  it("returns null for blank input without querying", async () => {
    await expect(getVerifiedCertificate("   ")).resolves.toBeNull();
    expect(find).not.toHaveBeenCalled();
  });
});
