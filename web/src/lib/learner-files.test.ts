import { describe, expect, it } from "vitest";
import { fileTypeLabel, formatFileSize, linkDownload, mediaDownload } from "./learner-files";

describe("learner downloads", () => {
  it("names the file type from the MIME type, then the name", () => {
    expect(fileTypeLabel({ mimeType: "application/pdf" })).toBe("PDF");
    expect(fileTypeLabel({ mimeType: "image/png" })).toBe("Image");
    expect(fileTypeLabel({ filename: "brief.DOCX" })).toBe("Word");
    expect(fileTypeLabel({ url: "https://x.test/files/deck.pptx?download=1" })).toBe("PowerPoint");
    expect(fileTypeLabel({ url: "https://docs.google.com/document/d/abc" })).toBe("");
  });

  it("formats sizes", () => {
    expect(formatFileSize(0)).toBe("");
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(840 * 1024)).toBe("840 KB");
    expect(formatFileSize(1.45 * 1024 * 1024)).toBe("1.4 MB");
    expect(formatFileSize(25 * 1024 * 1024)).toBe("25 MB");
  });

  it("builds file and link downloads", () => {
    expect(mediaDownload("Workbook", { url: "/media/w.pdf", mimeType: "application/pdf", filesize: 2048 })).toEqual({
      label: "Workbook",
      url: "/media/w.pdf",
      meta: "PDF · 2 KB",
      external: false,
    });
    expect(mediaDownload("", { url: "" })).toBeNull();
    expect(mediaDownload(null, 12)).toBeNull();
    expect(mediaDownload(" ", { url: "/media/x" })?.label).toBe("Download");
    expect(mediaDownload(" ", { url: "/media/x" })?.meta).toBe("File");
    expect(linkDownload("", "https://docs.google.com/x")).toEqual({
      label: "Open resource",
      url: "https://docs.google.com/x",
      meta: "Link",
      external: true,
    });
    expect(linkDownload("Slides", "https://x.test/a.pdf")?.meta).toBe("PDF · link");
    expect(linkDownload("x", "  ")).toBeNull();
  });
});
