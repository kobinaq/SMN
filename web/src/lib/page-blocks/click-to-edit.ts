/**
 * Click-to-edit contract between the live-preview iframe and the Payload admin
 * parent. Names match the Pages collection: the blocks array is `layout`, and each
 * block is wrapped with data-block-index / data-block-type / data-field-path.
 */
export const BLOCKS_FIELD = "layout";
export const C2E_SOURCE = "smn-click-to-edit";

export const BLOCK_ATTR = {
  index: "data-block-index",
  type: "data-block-type",
  path: "data-field-path",
} as const;

export type PreviewToAdmin =
  | { source: typeof C2E_SOURCE; type: "ready" }
  | { source: typeof C2E_SOURCE; type: "focus-field"; fieldPath: string; blockIndex: number; blockType: string };
export type AdminToPreview = { source: typeof C2E_SOURCE; type: "enable" };

export function blockFieldPath(index: number): string {
  return `${BLOCKS_FIELD}.${index}`;
}

/** Only dot paths under the blocks array, with numeric array indexes. Anything else is ignored. */
export function isValidFieldPath(path: unknown): path is string {
  return typeof path === "string" && new RegExp(`^${BLOCKS_FIELD}\\.\\d+(\\.[A-Za-z][A-Za-z0-9]*|\\.\\d+)*$`).test(path);
}

/** Payload admin ids: a field is `field-` + path with dots as double underscores, a block row is `<array>-row-<n>`. */
export function adminFieldId(path: string): string {
  return `field-${path.replace(/\./g, "__")}`;
}
export function adminRowId(index: number): string {
  return `${BLOCKS_FIELD}-row-${index}`;
}

export function isTrustedMessage(event: { origin: string; data: unknown }, origin: string): boolean {
  if (event.origin !== origin) return false;
  const data = event.data as { source?: unknown } | null;
  return typeof data === "object" && data !== null && data.source === C2E_SOURCE;
}

export function blockLabel(blockType: string): string {
  const words = blockType.replace(/-/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Block";
}

const FOCUSABLE = "input,textarea,select,[contenteditable]:not([contenteditable=false])";

/** First field in a block row a person can type into. Skips hidden, disabled, readonly and collapsed inputs, including the block name. */
export function firstFocusableField(root: HTMLElement): HTMLElement | null {
  const candidates = root.matches(FOCUSABLE) ? [root] : Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
  return (
    candidates.find((el) => {
      const input = el as HTMLInputElement;
      if (input.type === "hidden" || input.disabled || input.readOnly) return false;
      if (el.closest("[hidden],[aria-hidden=true],.collapsible--collapsed,.collapsible__content[hidden]")) return false;
      if (el.closest(".array-field__row-header, .blocks-field__block-header, [class*='blockName'], [class*='block-name']")) return false;
      if (/blockName$/.test(input.name || "") || /blockName$/.test(el.id || "")) return false;
      const style = getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden";
    }) ?? null
  );
}
