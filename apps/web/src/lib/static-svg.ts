/**
 * Safe static SVG mounter for compile-time generated SVG constants
 * (HQH_RETURN_MARK_SVG and the 24 prebaked card patterns).
 * Uses XML DOMParser + cloneNode with a bounded template cache (<= 32 entries)
 * instead of raw HTML string injection.
 */

const MAX_CACHE_ENTRIES = 32;
const templateCache = new Map<string, SVGElement>();

function parseSvgTemplate(svgMarkup: string): SVGElement | null {
  if (typeof DOMParser === "undefined" || typeof document === "undefined") {
    return null;
  }
  const cached = templateCache.get(svgMarkup);
  if (cached) {
    return cached;
  }
  try {
    const doc = new DOMParser().parseFromString(svgMarkup, "image/svg+xml");
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== "svg") {
      return null;
    }
    const imported = document.importNode(root, true) as unknown as SVGElement;
    if (templateCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = templateCache.keys().next().value;
      if (oldestKey !== undefined) {
        templateCache.delete(oldestKey);
      }
    }
    templateCache.set(svgMarkup, imported);
    return imported;
  } catch {
    return null;
  }
}

export function mountStaticSvg(
  node: HTMLElement,
  svgMarkup: string,
): { update(nextMarkup: string): void; destroy(): void } {
  let currentMarkup = "";

  function render(markup: string): void {
    if (markup === currentMarkup) return;
    currentMarkup = markup;
    node.replaceChildren();
    const template = parseSvgTemplate(markup);
    if (template) {
      node.appendChild(template.cloneNode(true));
    }
  }

  render(svgMarkup);

  return {
    update(nextMarkup: string) {
      render(nextMarkup);
    },
    destroy() {
      node.replaceChildren();
    },
  };
}
