/**
 * Labels for learner downloads: a short file type and a readable size, so a
 * learner on costly data can tell a 40 KB PDF from a 90 MB video before tapping.
 * Pure helpers, no Payload import.
 */

const TYPE_BY_EXTENSION: Record<string, string> = {
  pdf: "PDF",
  doc: "Word",
  docx: "Word",
  xls: "Excel",
  xlsx: "Excel",
  csv: "CSV",
  ppt: "PowerPoint",
  pptx: "PowerPoint",
  txt: "Text",
  md: "Text",
  zip: "ZIP",
  png: "Image",
  jpg: "Image",
  jpeg: "Image",
  gif: "Image",
  webp: "Image",
  svg: "Image",
  mp3: "Audio",
  m4a: "Audio",
  wav: "Audio",
  mp4: "Video",
  mov: "Video",
  webm: "Video",
};

const TYPE_BY_MIME_PREFIX: Array<[string, string]> = [
  ["application/pdf", "PDF"],
  ["application/msword", "Word"],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml", "Word"],
  ["application/vnd.ms-excel", "Excel"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml", "Excel"],
  ["application/vnd.ms-powerpoint", "PowerPoint"],
  ["application/vnd.openxmlformats-officedocument.presentationml", "PowerPoint"],
  ["application/zip", "ZIP"],
  ["text/csv", "CSV"],
  ["text/", "Text"],
  ["image/", "Image"],
  ["audio/", "Audio"],
  ["video/", "Video"],
];

function extensionOf(value: string): string {
  const path = value.split(/[?#]/)[0] || "";
  const name = path.split("/").pop() || "";
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** "PDF", "Word", … from a MIME type, a filename or a URL. Empty when unknown. */
export function fileTypeLabel(input: { mimeType?: string | null; filename?: string | null; url?: string | null }): string {
  const mime = (input.mimeType || "").toLowerCase();
  if (mime) {
    const match = TYPE_BY_MIME_PREFIX.find(([prefix]) => mime.startsWith(prefix));
    if (match) return match[1];
  }
  for (const candidate of [input.filename, input.url]) {
    if (!candidate) continue;
    const label = TYPE_BY_EXTENSION[extensionOf(candidate)];
    if (label) return label;
  }
  return "";
}

/** "820 KB", "1.4 MB". Empty when the size is unknown. */
export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
}

export type LearnerDownload = {
  label: string;
  url: string;
  /** "PDF · 820 KB", "Link". */
  meta: string;
  external: boolean;
};

type MediaLike = { url?: string | null; filename?: string | null; mimeType?: string | null; filesize?: number | null };

/** An uploaded file (lesson attachment or session resource). Null when it has no URL. */
export function mediaDownload(label: string | null | undefined, file: unknown, fallbackLabel = "Download"): LearnerDownload | null {
  if (!file || typeof file !== "object") return null;
  const media = file as MediaLike;
  const url = media.url || "";
  if (!url) return null;
  const parts = [fileTypeLabel(media), formatFileSize(media.filesize)].filter(Boolean);
  return {
    label: label?.trim() || fallbackLabel,
    url,
    meta: parts.join(" · ") || "File",
    external: false,
  };
}

/** An external link such as a Google Doc or article. */
export function linkDownload(label: string | null | undefined, url: string | null | undefined): LearnerDownload | null {
  const href = url?.trim() || "";
  if (!href) return null;
  const type = fileTypeLabel({ url: href });
  return {
    label: label?.trim() || "Open resource",
    url: href,
    meta: type ? `${type} · link` : "Link",
    external: true,
  };
}
