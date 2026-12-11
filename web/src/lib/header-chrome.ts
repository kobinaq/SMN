export type HeaderTone = "light" | "ink";

/**
 * Over the home hero the header is transparent and sits on the hero's
 * near-black ground. Scroll and the open mobile menu put the canvas bar behind
 * it instead. Every state is a dark ground, so the type uses the default
 * tokens and the logo is always the white lockup.
 */
export function headerTone(pathname: string, scrolled: boolean, menuOpen: boolean, darkHomeHero = true): HeaderTone {
  return darkHomeHero && pathname === "/" && !scrolled && !menuOpen ? "light" : "ink";
}

/** Exact for `/` so nested routes do not mark the parent current. */
export function pathMatches(pathname: string, href: string) {
  if (href === "/") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
