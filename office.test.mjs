import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
// Resolve the same browser build linked at publish time by Gateway.csproj.
const code = readFileSync("gateway/wwwroot/office.js", "utf8").replace(
  "./zip.js",
  new URL("./node_modules/fflate/esm/browser.js", import.meta.url).href,
);
const { readRows, report, readDocument } = await import(
  "data:text/javascript;base64," + Buffer.from(code).toString("base64")
);
test("CSV preview preserves quoting and removes soft hyphens, rejects extra or formula cells", async () => {
  const rows = (s) => readRows(new File([s], "fictional.csv"), 3);
  assert.equal(
    await rows('"De,taļa",1,2\r\n"Ex""am\u00adple",3,4'),
    'De,taļa | 1 | 2\nEx"ample | 3 | 4',
  );
  for (const s of ["=SUM(A1),3,4", "A,1,2,3", "A|B,1,2", "A,,3", '"broken,1,2'])
    await assert.rejects(rows(s));
});
test("Office output encodes text and never emits a spreadsheet formula", async () => {
  for (const type of ["xlsx", "docx"]) {
    const parts = unzipSync(
      new Uint8Array(
        await report(type, "Fictional", [
          { label: "=A1<&", total: 3 },
        ]).arrayBuffer(),
      ),
    );
    const text = strFromU8(
      parts[type === "xlsx" ? "xl/worksheets/sheet1.xml" : "word/document.xml"],
    );
    assert.match(text, /=A1&lt;&amp;/);
    assert.doesNotMatch(text, /<f[ >]/);
  }
});
test("Microsoft 365 previews normalize text and reject unsafe files", async () => {
  const read = (s, name) => readDocument(new File([s], name));
  assert.equal(await read("A\u00adB\r\nC","mail.txt"),"AB\nC");
  const vtt = "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n<v Test>Labdien</v>";
  assert.equal((await read(vtt,"meeting.vtt")).trim(),"Test · Labdien");
  for (const [s,file] of [["bad","x.vtt"],["bad\u202e","x.md"],["a".repeat(40001),"x.txt"],["x","mail.msg"],["x","x.docx"]])
    await assert.rejects(read(s,file));
});
