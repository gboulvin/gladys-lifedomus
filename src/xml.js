// -----------------------------------------------------------------------------
// Minimal XML reader for the SOAP answers of the Lifedomus box.
//
// The only dependency of the project is the SDK, so the answers (flat, trusted
// data from the local box, no DTD) are read by this small parser instead of a
// library. It keeps the tag names without their namespace prefix.
// -----------------------------------------------------------------------------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name) => {
    if (name[0] === '#') {
      const code =
        name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[name] ?? match;
  });
}

/**
 * Parse an XML document into `{ tag, text, children }` nodes.
 * @param {string} xml
 */
export function parseXml(xml) {
  const root = { tag: '#root', text: '', children: [] };
  const stack = [root];
  const token =
    /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([^\s/>!?]+)[^>]*?(\/?)>|([^<]+)/g;
  let match;
  while ((match = token.exec(xml)) !== null) {
    const [, cdata, closing, rawName, selfClosing, text] = match;
    const top = stack[stack.length - 1];
    if (cdata !== undefined) {
      top.text += cdata;
    } else if (text !== undefined) {
      top.text += decode(text);
    } else if (rawName !== undefined) {
      const tag = rawName.includes(':') ? rawName.slice(rawName.indexOf(':') + 1) : rawName;
      if (closing) {
        if (stack.length < 2 || top.tag !== tag) {
          throw new Error(`Unexpected closing tag </${rawName}>`);
        }
        stack.pop();
      } else {
        const node = { tag, text: '', children: [] };
        top.children.push(node);
        if (!selfClosing) {
          stack.push(node);
        }
      }
    }
  }
  if (stack.length !== 1) {
    throw new Error('Unclosed XML element');
  }
  return root;
}

/** Direct children of `node` named `tag`. */
export function findAll(node, tag) {
  return node ? node.children.filter((child) => child.tag === tag) : [];
}

/** First descendant of `node` following a `a/b/c` path of tag names. */
export function find(node, path) {
  let current = node;
  for (const tag of path.split('/')) {
    current = findAll(current, tag)[0];
    if (!current) {
      return undefined;
    }
  }
  return current;
}

/** Trimmed text at `path`, `''` when absent. */
export function text(node, path) {
  return find(node, path)?.text.trim() ?? '';
}

/** Every element named `tag` anywhere under `node`. */
export function descendants(node, tag) {
  const found = [];
  for (const child of node.children) {
    if (child.tag === tag) {
      found.push(child);
    }
    found.push(...descendants(child, tag));
  }
  return found;
}

/** Escape a value for an XML text node. */
export function escapeXml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
