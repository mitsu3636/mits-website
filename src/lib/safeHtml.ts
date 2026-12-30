/**
 * Safe HTML & URL sanitization utilities for untrusted CMS / rich-text payloads.
 */

const ALLOWED_TAGS = new Set([
  "p", "br", "hr", "div", "span", "strong", "b", "em", "i", "u", "s",
  "sub", "sup", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6",
  "blockquote", "pre", "code", "a", "table", "thead", "tbody", "tr", "th", "td",
  "img",
]);

const DROP_WITH_CHILDREN = new Set([
  "script", "style", "iframe", "object", "embed", "applet",
  "form", "input", "button", "textarea", "select",
  "svg", "math", "base", "link", "meta", "noscript",
]);

const ALLOWED_ATTRS = new Set([
  "href", "title", "target", "rel", "src", "alt", "width", "height", "class",
  "colspan", "rowspan",
]);

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

/**
 * Validates a URL for href / action usage.
 * Rejects javascript:, vbscript:, data:, control chars, and protocol-relative // attacks unless standard https/http or local single-slash paths.
 */
export function sanitizeUrl(url?: string | null, allowMailTel = true): string | undefined {
  if (typeof url !== "string") return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  // Remove ASCII control chars / whitespace tricks used to obfuscate "javascript:"
  // eslint-disable-next-line no-control-regex
  const normalized = trimmed.replace(/[\u0000-\u001F\u007F\s]+/g, "");
  if (!normalized) return undefined;

  // Reject protocol-relative URLs like "//evil.com" or "/\evil.com"
  if (normalized.startsWith("//") || normalized.startsWith("/\\") || normalized.startsWith("\\")) {
    return undefined;
  }

  // Allow safe relative paths and same-page fragments
  if (
    normalized.startsWith("/") ||
    normalized.startsWith("./") ||
    normalized.startsWith("../") ||
    normalized.startsWith("#")
  ) {
    return trimmed;
  }

  try {
    const parsed = new URL(normalized);
    if (!SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
      return undefined;
    }
    if (!allowMailTel && (parsed.protocol === "mailto:" || parsed.protocol === "tel:")) {
      return undefined;
    }
    return trimmed;
  } catch {
    return undefined;
  }
}

function regexSanitizeHtml(html: string): string {
  // Remove dangerous elements including inner content
  let clean = html.replace(
    /<\s*(script|style|iframe|object|embed|applet|form|svg|math|noscript)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ""
  );
  clean = clean.replace(
    /<\s*(script|style|iframe|object|embed|applet|form|input|button|textarea|select|svg|math|base|link|meta|noscript)\b[^>]*\/?>/gi,
    ""
  );

  // Strip event handlers, srcdoc, style, and unsafe href/src attributes on remaining tags
  clean = clean.replace(/<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g, (_match, slash: string, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return "";
    }
    if (slash) {
      return `</${tag}>`;
    }

    const keptAttrs: string[] = [];
    const attrRegex = /([a-zA-Z0-9:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrRegex.exec(rawAttrs)) !== null) {
      const name = attrMatch[1].toLowerCase();
      const value = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "";
      if (name.startsWith("on") || !ALLOWED_ATTRS.has(name)) continue;

      if (name === "href") {
        const safeHref = sanitizeUrl(value, true);
        if (safeHref) keptAttrs.push(`href="${safeHref.replace(/"/g, "&quot;")}"`);
        continue;
      }
      if (name === "src") {
        const safeSrc = sanitizeUrl(value, false);
        if (safeSrc) keptAttrs.push(`src="${safeSrc.replace(/"/g, "&quot;")}"`);
        continue;
      }
      if (name === "target") {
        const t = value === "_blank" ? "_blank" : "_self";
        keptAttrs.push(`target="${t}"`);
        continue;
      }
      if (name === "rel") continue; // normalized below for <a>
      keptAttrs.push(`${name}="${value.replace(/"/g, "&quot;")}"`);
    }

    if (tag === "a") {
      keptAttrs.push('rel="noopener noreferrer"');
    }

    const attrStr = keptAttrs.length > 0 ? ` ${keptAttrs.join(" ")}` : "";
    return `<${tag}${attrStr}>`;
  });

  return clean;
}

/**
 * Sanitizes untrusted CMS HTML descriptions using an allowlist of safe tags & attributes.
 */
export function sanitizeHtml(html?: string | null): string {
  if (typeof html !== "string" || !html.trim()) return "";

  if (typeof DOMParser === "undefined") {
    return regexSanitizeHtml(html);
  }

  const doc = new DOMParser().parseFromString(html, "text/html");

  const cleanNode = (node: Node): void => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === 8) {
        // Remove HTML comments
        node.removeChild(child);
        continue;
      }
      if (child.nodeType !== 1) continue; // Keep text nodes

      const el = child as Element;
      const tag = el.tagName.toLowerCase();

      if (DROP_WITH_CHILDREN.has(tag)) {
        node.removeChild(el);
        continue;
      }

      cleanNode(el);

      if (!ALLOWED_TAGS.has(tag)) {
        // Unwrap disallowed tag while keeping sanitized child text/elements
        const frag = doc.createDocumentFragment();
        while (el.firstChild) {
          frag.appendChild(el.firstChild);
        }
        node.replaceChild(frag, el);
        continue;
      }

      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (name.startsWith("on") || !ALLOWED_ATTRS.has(name)) {
          el.removeAttribute(attr.name);
          continue;
        }
        if (name === "href") {
          const safeHref = sanitizeUrl(attr.value, true);
          if (!safeHref) {
            el.removeAttribute(attr.name);
          } else {
            el.setAttribute("href", safeHref);
          }
        } else if (name === "src") {
          const safeSrc = sanitizeUrl(attr.value, false);
          if (!safeSrc) {
            el.removeAttribute(attr.name);
          } else {
            el.setAttribute("src", safeSrc);
          }
        } else if (name === "target") {
          el.setAttribute("target", attr.value === "_blank" ? "_blank" : "_self");
        }
      }

      if (tag === "a" && el.hasAttribute("href")) {
        el.setAttribute("rel", "noopener noreferrer");
      }
    }
  };

  cleanNode(doc.body);
  return doc.body.innerHTML;
}
