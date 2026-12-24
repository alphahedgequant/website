// Small readers for the files regulators publish: delimited text and OpenDocument spreadsheets. No dependencies.
import {inflateRawSync} from "node:zlib";

/** Delimited text -> rows of strings. Quotes, doubled quotes and line breaks inside quotes are handled. */
export function parseDelimited(text, sep) {
  const s = String(text || "").replace(/^\uFEFF/, ""), d = sep || ([";", ",", "\t"].map(c => [c, s.slice(0, s.indexOf("\n") + 1 || s.length).split(c).length]).sort((a, b) => b[1] - a[1])[0][0]);
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"' && !cell) q = true;
    else if (c === d) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
/** Bytes -> text, for files that arrive as UTF-16 without saying so. */
export function decodeText(buf) {
  const b = new Uint8Array(buf);
  if ((b[0] === 255 && b[1] === 254) || (b.length > 3 && b[1] === 0 && b[3] === 0)) return new TextDecoder("utf-16le").decode(b);
  return new TextDecoder("utf-8").decode(b);
}
/** One file out of a zip archive, or null. */
export function unzipEntry(buf, test) {
  const b = Buffer.from(buf); let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) return null;
  let p = b.readUInt32LE(e + 16);
  for (let i = b.readUInt16LE(e + 10); i > 0 && b.readUInt32LE(p) === 0x02014b50; i--) {
    const nl = b.readUInt16LE(p + 28), name = b.toString("utf8", p + 46, p + 46 + nl);
    if (test(name)) {
      const lo = b.readUInt32LE(p + 42), at = lo + 30 + b.readUInt16LE(lo + 26) + b.readUInt16LE(lo + 28), raw = b.subarray(at, at + b.readUInt32LE(p + 20));
      return b.readUInt16LE(p + 10) === 8 ? inflateRawSync(raw) : raw;
    }
    p += 46 + nl + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return null;
}
const plain = s => s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, "&").trim();
/** Rows of an .ods sheet's content.xml, as the text shown in each cell. */
export function odsRows(xml) {
  return (String(xml || "").match(/<table:table-row[\s\S]*?<\/table:table-row>/g) || []).map(r => {
    const out = [];
    for (const m of r.matchAll(/<table:(?:covered-)?table-cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:(?:covered-)?table-cell>)/g)) {
      const n = Math.min(50, Number(m[1].match(/number-columns-repeated="(\d+)"/)?.[1] || 1)), v = m[2] ? plain(m[2]) : "";
      for (let i = 0; i < n; i++) out.push(v);
    }
    return out;
  });
}
