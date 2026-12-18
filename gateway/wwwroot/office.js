import { Unzip, UnzipInflate, zipSync, strToU8 } from "./zip.js";
const check = (ok) => {
  if (!ok) throw Error("Check file");
};
const decode = (bytes) =>
  new TextDecoder("utf-8", { fatal: true }).decode(bytes);
function xmlParts(bytes, word = false) {
  const files = new Map();
  let total = 0,
    entries = 0;
  const unzip = new Unzip((file) => {
    check(++entries <= 128);
    if (word ? file.name !== "word/document.xml" : !/^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(file.name))
      return;
    check(
      !files.has(file.name) &&
        !file.name.includes("sheet2.") &&
        !file.name.match(/sheet(?!1\.)\d/),
    );
    files.set(file.name, null);
    const chunks = [];
    file.ondata = (err, chunk, end) => {
      check(!err && (total += chunk.length) <= 2000000);
      chunks.push(chunk);
      if (end) {
        const buffer = new Uint8Array(chunks.reduce((n, x) => n + x.length, 0));
        let offset = 0;
        for (const x of chunks) {
          buffer.set(x, offset);
          offset += x.length;
        }
        const raw = decode(buffer);
        check(!/<!DOCTYPE|<!ENTITY/i.test(raw));
        const doc = new DOMParser().parseFromString(raw, "application/xml");
        check(!doc.querySelector("parsererror"));
        files.set(file.name, doc);
      }
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  for (let i = 0; i < bytes.length; i += 1024)
    unzip.push(bytes.subarray(i, i + 1024), i + 1024 >= bytes.length);
  return files;
}
function workbook(bytes) {
  const files = xmlParts(bytes);
  const all = (e, key) => Array.from(e.getElementsByTagNameNS("*", key));
  const content = (e) =>
    all(e, "t")
      .map((t) => t.textContent)
      .join("");
  const sheet = files.get("xl/worksheets/sheet1.xml");
  check(sheet && !all(sheet, "f").length);
  const strings = files.has("xl/sharedStrings.xml")
    ? all(files.get("xl/sharedStrings.xml"), "si").map(content)
    : [];
  return all(sheet, "row").map((row, i) => {
    check(!["1","true"].includes(row.getAttribute("hidden")));
    return all(row, "c").map((cell, j) => {
      check(cell.getAttribute("r") === String.fromCharCode(65 + j) + (i + 1));
      const type = cell.getAttribute("t") || "n";
      const v = all(cell, "v")[0]?.textContent;
      check(["s", "inlineStr", "n", "d"].includes(type));
      return type === "s"
        ? strings[v]
        : type === "inlineStr"
          ? content(cell)
          : v;
    });
  });
}
function csv(text) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\n$/, "")
    .split("\n")
    .map((line) => {
      const row = [];
      let rest = line;
      do {
        const m = /^(?:"((?:[^"]|"")*)"|([^",]*))(,|$)/.exec(rest);
        check(m);
        row.push(m[1]?.replaceAll('""', '"') ?? m[2]);
        rest = rest.slice(m[0].length);
        if (!m[3]) break;
      } while (true);
      return row;
    });
}
export async function readRows(file, width) {
  check(
    file.size > 0 && file.size <= 1000000 && /\.(csv|xlsx)$/i.test(file.name),
  );
  const bytes = new Uint8Array(await file.arrayBuffer());
  const rows = /\.xlsx$/i.test(file.name)
    ? workbook(bytes)
    : csv(decode(bytes));
  check(rows.length > 0 && rows.length <= 500);
  const result = rows
    .map((row) => {
      check(
        row.length === width &&
          row.every(
            (x) =>
              typeof x === "string" &&
              x.trim() &&
              !/[|\r\n]/.test(x) &&
              !/^\s*[=+@]/.test(x),
          ),
      );
      return row.join(" | ");
    })
    .join("\n")
    .replaceAll("\u00ad", "");
  check(result.length <= 40000);
  return result;
}
const xml = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export function report(type, title, items) {
  const keys = [...new Set(items.flatMap(Object.keys))];
  const rows = [
    [title],
    keys,
    ...items.map((o) => keys.map((k) => o[k] ?? "")),
  ];
  const root = "http://schemas.openxmlformats.org/";
  const rel = root + "officeDocument/2006/relationships";
  const doc = type === "docx";
  const file = doc ? "word/document.xml" : "xl/workbook.xml";
  const main = doc ? "wordprocessingml.document" : "spreadsheetml.sheet";
  const mime = "application/vnd.openxmlformats-officedocument.";
  const ns = root + "spreadsheetml/2006/main";
  const relation = (target, kind) =>
    '<Relationships xmlns="' +
    root +
    'package/2006/relationships"><Relationship Id="rId1" Type="' +
    rel +
    "/" +
    kind +
    '" Target="' +
    target +
    '"/></Relationships>';
  const parts = {
    "[Content_Types].xml":
      '<Types xmlns="' +
      root +
      'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/' +
      file +
      '" ContentType="' +
      mime +
      main +
      '.main+xml"/>' +
      (doc
        ? ""
        : '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="' +
          mime +
          'spreadsheetml.worksheet+xml"/>') +
      "</Types>",
    "_rels/.rels": relation(file, "officeDocument"),
  };
  if (doc)
    parts[file] =
      '<w:document xmlns:w="' +
      root +
      'wordprocessingml/2006/main"><w:body>' +
      rows
        .map(
          (r) =>
            '<w:p><w:r><w:t xml:space="preserve">' +
            xml(r.join(" | ")).replaceAll("\n", "</w:t><w:br/><w:t>") +
            "</w:t></w:r></w:p>",
        )
        .join("") +
      "</w:body></w:document>";
  else {
    parts[file] =
      '<workbook xmlns="' +
      ns +
      '" xmlns:r="' +
      rel +
      '"><sheets><sheet name="Review" sheetId="1" r:id="rId1"/></sheets></workbook>';
    parts["xl/_rels/workbook.xml.rels"] = relation(
      "worksheets/sheet1.xml",
      "worksheet",
    );
    parts["xl/worksheets/sheet1.xml"] =
      '<worksheet xmlns="' +
      ns +
      '"><sheetData>' +
      rows
        .map(
          (r, i) =>
            '<row r="' +
            (i + 1) +
            '">' +
            r
              .map(
                (v, j) =>
                  '<c r="' +
                  String.fromCharCode(65 + j) +
                  (i + 1) +
                  '" ' +
                  (typeof v === "number"
                    ? "><v>" + v + "</v>"
                    : 't="inlineStr"><is><t xml:space="preserve">' +
                      xml(v) +
                      "</t></is>") +
                  "</c>",
              )
              .join("") +
            "</row>",
        )
        .join("") +
      "</sheetData></worksheet>";
  }
  return new Blob(
    [
      zipSync(
        Object.fromEntries(
          Object.entries(parts).map(([k, v]) => [k, strToU8(v)]),
        ),
      ),
    ],
    { type: mime + main },
  );
}

// Only body paragraphs are supported. No remote resources or HTML are rendered.
export async function readDocument(file) {
  check(file.size > 0 && file.size <= 2000000);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text;
  if (/\.docx$/i.test(file.name)) {
    const doc = xmlParts(bytes,true).get("word/document.xml");
    const ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const body = doc?.getElementsByTagNameNS(ns,"body")[0];
    check(body && !body.querySelector("del,ins,vanish,altChunk,txbxContent,webHidden,moveFrom,moveTo"));
    const lines = [];
    for (const paragraph of body.getElementsByTagNameNS(ns,"p")) {
      let line = "";
      for (const run of paragraph.getElementsByTagNameNS(ns,"r")) {
        for (const item of run.children) {
          if (item.namespaceURI !== ns) continue;
          if (item.localName === "t") line += item.textContent;
          if (item.localName === "tab") line += "\t";
          if (["br","cr"].includes(item.localName)) line += "\n";
        }
      }
      lines.push(line);
    }
    text = lines.join("\n");
  } else {
    check(/\.(txt|md|vtt)$/i.test(file.name));
    text = decode(bytes).replace(/\r\n?/g,"\n");
    if (/\.vtt$/i.test(file.name)) {
      check(/^WEBVTT(?:[ \t].*)?\n/.test(text) && text.includes("-->"));
      text = text.split("\n").slice(1).filter(line => !line.includes("-->"))
        .map(line => line.replace(/<v ([^>]+)>/g,"$1 · ").replaceAll("</v>","")).join("\n");
    }
  }
  text = text.replaceAll("\u00ad","");
  check(text.trim() && text.length <= 40000 && !/[\p{Cf}\p{Cs}\x00-\x08\x0b-\x1f\x7f-\x9f]/u.test(text));
  return text;
}
