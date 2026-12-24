import DOMPurify from "dompurify";
import { Marked } from "marked";

// Only accept Markdown syntax. Sanitize the parser output before inserting any nodes.
const parser = new Marked({ gfm: true, renderer: { html: () => "" } });

export type Heading = {
  key: string;
  label: string;
  node: HTMLElement;
  parent?: string;
};

function headings(fragment: DocumentFragment) {
  const result: Heading[] = [];
  const counts = new Map<string, number>();
  let parent: string | undefined;
  for (const node of fragment.querySelectorAll<HTMLElement>("h2, h3")) {
    const label = node.textContent.trim();
    const child = node.tagName === "H3";
    if (!label || (child && !parent)) continue;
    // Keep state on renumbering, and distinguish repeated names within one section.
    const name = label.replace(/^\d+(?:\.\d+)*[.、]?\s+/, "") || label;
    const path = JSON.stringify([child ? parent : null, name]);
    const count = (counts.get(path) ?? 0) + 1;
    counts.set(path, count);
    const key = path + count;
    result.push({ key, label, node, parent: child ? parent : undefined });
    if (!child) parent = key;
  }
  return result;
}

function resource(value: string | null, image: boolean) {
  if (!value) return null;
  try {
    const url = new URL(value.replace(/^(?:\.\/)?public\//, "./"), document.baseURI);
    if (url.protocol === "https:" || url.protocol === "http:" || (!image && url.protocol === "mailto:")) {
      return url.href;
    }
  } catch {
    // Keep the readable label if the URL cannot be resolved.
  }
  return null;
}

export function parseDocument(source: string) {
  const fragment = DOMPurify.sanitize(parser.parse(source, { async: false }), {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: [
      "h1", "h2", "h3", "h4", "h5", "h6", "p", "em", "strong", "del", "a", "img",
      "ul", "ol", "li", "input", "table", "thead", "tbody", "th", "td", "tr",
      "blockquote", "pre", "code", "hr", "br",
    ],
    ALLOWED_ATTR: ["src", "alt", "title", "href", "start", "align", "type", "disabled", "checked"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
  if (!fragment) throw new Error("Invalid Markdown");
  for (const link of fragment.querySelectorAll("a")) {
    const url = resource(link.getAttribute("href"), false);
    if (!url) link.replaceWith(...link.childNodes);
    else {
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  }
  for (const image of fragment.querySelectorAll("img")) {
    const url = resource(image.getAttribute("src"), true);
    if (url) image.src = url;
    else image.replaceWith(image.alt);
  }
  for (const table of fragment.querySelectorAll("table")) {
    const wrapper = document.createElement("div");
    wrapper.className = "table-scroll";
    table.replaceWith(wrapper);
    wrapper.append(table);
  }
  return { fragment, entries: headings(fragment) };
}
