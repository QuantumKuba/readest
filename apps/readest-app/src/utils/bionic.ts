const BIONIC_NODE_ATTR = 'data-readest-bionic-node';
const BIONIC_ORIGINAL_ATTR = 'data-readest-bionic-original';
const BIONIC_STYLE_ID = 'readest-bionic-style';

const isTransformableText = (text: string): boolean => {
  const trimmed = text.trim();
  if (!trimmed) return false;
  return /\p{L}/u.test(trimmed);
};

const shouldSkipNode = (node: Node): boolean => {
  const parent = node.parentElement;
  if (!parent) return true;
  if (parent.closest(`[${BIONIC_NODE_ATTR}]`)) return true;

  const forbiddenTag = parent.closest(
    'script, style, textarea, code, pre, kbd, svg, math, annotation, .annotationLayer',
  );
  return !!forbiddenTag;
};

const escapeHTML = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const toBoldPrefixLength = (word: string, ratio: number): number => {
  const chars = [...word];
  if (chars.length <= 1) return chars.length;
  return Math.max(1, Math.min(chars.length - 1, Math.round(chars.length * ratio)));
};

const buildBionicHTML = (text: string, ratio: number): string => {
  const parts = text.match(/\p{L}[\p{L}\p{M}\p{N}'’-]*|[^\p{L}]+/gu) ?? [text];
  let changed = false;

  const html = parts
    .map((part) => {
      if (!/^\p{L}/u.test(part) || [...part].length < 3) {
        return escapeHTML(part);
      }

      const splitIndex = toBoldPrefixLength(part, ratio);
      const chars = [...part];
      const head = chars.slice(0, splitIndex).join('');
      const tail = chars.slice(splitIndex).join('');
      changed = true;
      return `<span class="readest-bionic-head">${escapeHTML(head)}</span>${escapeHTML(tail)}`;
    })
    .join('');

  return changed ? html : '';
};

const ensureBionicStyle = (doc: Document): void => {
  if (doc.getElementById(BIONIC_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = BIONIC_STYLE_ID;
  style.textContent = `
    .readest-bionic-head {
      font-weight: 700;
    }
  `;
  doc.head?.appendChild(style);
};

const transformTextNode = (node: Text, ratio: number): void => {
  if (!node.parentElement) return;
  if (!isTransformableText(node.data)) return;
  if (shouldSkipNode(node)) return;

  const transformed = buildBionicHTML(node.data, ratio);
  if (!transformed) return;

  const wrapper = node.ownerDocument.createElement('span');
  wrapper.setAttribute(BIONIC_NODE_ATTR, '1');
  wrapper.setAttribute(BIONIC_ORIGINAL_ATTR, node.data);
  wrapper.innerHTML = transformed;
  node.replaceWith(wrapper);
};

const applyToNodeTree = (root: ParentNode, ratio: number): void => {
  const doc = root.ownerDocument ?? (root as Document);
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    textNodes.push(current as Text);
    current = walker.nextNode();
  }

  textNodes.forEach((node) => transformTextNode(node, ratio));
};

const cleanupBionicNodes = (doc: Document): void => {
  const nodes = doc.querySelectorAll<HTMLElement>(`[${BIONIC_NODE_ATTR}]`);
  nodes.forEach((node) => {
    const original = node.getAttribute(BIONIC_ORIGINAL_ATTR);
    if (original == null) return;
    node.replaceWith(doc.createTextNode(original));
  });
};

const isPDFLikeDocument = (doc: Document): boolean => {
  return !!doc.querySelector('.textLayer');
};

export const applyBionicReadingToDocument = (doc: Document, ratio: number): (() => void) | null => {
  const safeRatio = Math.min(0.8, Math.max(0.3, ratio));
  ensureBionicStyle(doc);
  cleanupBionicNodes(doc);

  if (isPDFLikeDocument(doc)) {
    const textLayer = doc.querySelector('.textLayer');
    if (!textLayer) return null;
    applyToNodeTree(textLayer, safeRatio);

    const observer = new MutationObserver(() => {
      applyToNodeTree(textLayer, safeRatio);
    });
    observer.observe(textLayer, { childList: true, subtree: true });
    return () => observer.disconnect();
  }

  const root = doc.body;
  if (!root) return null;
  applyToNodeTree(root, safeRatio);
  return null;
};

export const removeBionicReadingFromDocument = (doc: Document): void => {
  cleanupBionicNodes(doc);
};
