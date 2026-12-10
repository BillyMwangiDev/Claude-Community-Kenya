/**
 * Reader for the Next.js "flight" data that every server-rendered page embeds as
 * self.__next_f.push([1, "..."]) script tags.
 *
 * The preview-only live data fallback uses it to read the public pages of the live site
 * (events, blog, showcase, about) because those pages have no JSON API. It is a plain parser:
 * no network access, no secrets. A page whose format cannot be read yields no rows, and callers
 * fall back to the empty states.
 */

export type FlightRows = { json: Map<string, string>; text: Map<string, string> };

const SCRIPT_PUSH = /self\.__next_f\.push\((\[[\s\S]*?\])\)\s*<\/script>/g;

/** Joins the data chunks of one HTML page into the raw flight stream. */
export function extractStream(html: string): string {
  const parts: string[] = [];
  for (const match of html.matchAll(SCRIPT_PUSH)) {
    try {
      const entry: unknown = JSON.parse(match[1]);
      if (Array.isArray(entry) && entry[0] === 1 && typeof entry[1] === "string") parts.push(entry[1]);
    } catch {
      // Not a data chunk. Skip it.
    }
  }
  return parts.join("");
}

/**
 * Splits the stream into rows. A row is "id:payload" (hints have an empty id and are skipped). A text row is "id:T<hexByteLength>,<bytes>" and
 * is followed directly by the next row. Every other row ends at a new line.
 */
export function parseRows(stream: string): FlightRows {
  const bytes = new TextEncoder().encode(stream);
  const decoder = new TextDecoder();
  const json = new Map<string, string>();
  const text = new Map<string, string>();
  const NL = 10;
  const COLON = 58;
  let i = 0;
  while (i < bytes.length) {
    let colon = i;
    while (colon < bytes.length && bytes[colon] !== COLON && colon - i < 12) colon++;
    if (colon >= bytes.length || bytes[colon] !== COLON) break;
    const id = decoder.decode(bytes.subarray(i, colon));
    if (!/^[0-9a-f]*$/i.test(id)) break;
    const p = colon + 1;
    if (bytes[p] === 84 /* T */) {
      let q = p + 1;
      while (q < bytes.length && bytes[q] !== 44 /* , */) q++;
      const length = parseInt(decoder.decode(bytes.subarray(p + 1, q)), 16);
      if (!Number.isFinite(length)) break;
      const start = q + 1;
      text.set(id, decoder.decode(bytes.subarray(start, start + length)));
      i = start + length;
      continue;
    }
    let end = p;
    while (end < bytes.length && bytes[end] !== NL) end++;
    // Rows without an id (":HL[...]" resource hints) carry no data.
    if (id !== "") json.set(id, decoder.decode(bytes.subarray(p, end)));
    i = end + 1;
  }
  return { json, text };
}

/** Turns the encodings flight uses for values back into plain values. */
export function decodeValue(value: unknown, rows: FlightRows): unknown {
  if (typeof value === "string") {
    if (value === "$undefined") return undefined;
    if (value.startsWith("$D")) return value.slice(2);
    if (value.startsWith("$$")) return value.slice(1);
    const ref = /^\$([0-9a-f]+)$/i.exec(value);
    if (ref && rows.text.has(ref[1])) return rows.text.get(ref[1]);
    return value;
  }
  if (Array.isArray(value)) return value.map((v) => decodeValue(v, rows));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .map(([k, v]) => [k, decodeValue(v, rows)] as const)
        .filter(([, v]) => v !== undefined),
    );
  }
  return value;
}

function walk(node: unknown, visit: (key: string, value: unknown) => boolean): boolean {
  if (Array.isArray(node)) return node.some((n) => walk(n, visit));
  if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (visit(key, value)) return true;
      if (walk(value, visit)) return true;
    }
  }
  return false;
}

/** The parsed JSON of every row that holds structured data. */
function* jsonRows(rows: FlightRows): Generator<unknown> {
  for (const raw of rows.json.values()) {
    if (raw.length < 2 || (raw[0] !== "[" && raw[0] !== "{")) continue;
    try {
      yield JSON.parse(raw);
    } catch {
      // Not plain JSON. Skip it.
    }
  }
}

/**
 * The first value stored under `key` that passes `accept`, decoded. Returns null when the page has no
 * such value (for example, when the page format changes).
 */
export function findByKey<T>(rows: FlightRows, key: string, accept: (v: unknown) => boolean): T | null {
  let found: unknown = null;
  for (const row of jsonRows(rows)) {
    const hit = walk(row, (k, v) => {
      if (k === key && accept(v)) {
        found = v;
        return true;
      }
      return false;
    });
    if (hit) return decodeValue(found, rows) as T;
  }
  return null;
}

export const isObjectArrayWithSlug = (v: unknown): boolean =>
  Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === "object" && typeof (x as { slug?: unknown }).slug === "string");

/** Parses a page and returns the array stored under `key`, or an empty list. */
export function readArray<T>(html: string, key: string, accept: (v: unknown) => boolean = isObjectArrayWithSlug): T[] {
  const rows = parseRows(extractStream(html));
  return findByKey<T[]>(rows, key, accept) ?? [];
}

/** Parses a page and returns the object stored under `key`, or null. */
export function readObject<T>(html: string, key: string, accept: (v: unknown) => boolean): T | null {
  return findByKey<T>(parseRows(extractStream(html)), key, accept);
}
