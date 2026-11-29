import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../app/screenplay-section.tsx", import.meta.url),
  "utf8",
);
const packageJson = JSON.parse(readFileSync(
  new URL("../package.json", import.meta.url),
  "utf8",
));
const workerScript = readFileSync(
  new URL("../scripts/copy-pdfjs-worker.mjs", import.meta.url),
  "utf8",
);

test("Screenplay reader renders original PDF pages with PDF.js", () => {
  assert.match(source, /import\("pdfjs-dist\/legacy\/build\/pdf\.mjs"\)/);
  assert.match(source, /pdfjsLib\.getDocument/);
  assert.match(source, /page\.render\(/);
  assert.match(source, /devicePixelRatio/);
  assert.match(source, /IntersectionObserver/);
  assert.match(source, /rootMargin:\s*"1000px 0px"/);
  assert.match(source, /تحميل PDF الأصلي/);
  assert.match(source, /طباعة \/ حفظ PDF/);
  assert.match(source, /إغلاق القراءة/);
  assert.doesNotMatch(source, /screenplay-data|renderScriptLine|SceneData|getTextContent/);
});

test("PDF.js uses a locally served worker matching the pinned dependency", () => {
  assert.equal(packageJson.dependencies["pdfjs-dist"], "5.4.624");
  assert.match(source, /GlobalWorkerOptions\.workerSrc = "\/vendor\/pdf\.worker\.min\.mjs"/);
  assert.match(workerScript, /legacy\/build\/pdf\.worker\.min\.mjs/);
  assert.equal(packageJson.scripts.postinstall, "node scripts/copy-pdfjs-worker.mjs");
});

test("all ten original screenplay PDFs remain available", () => {
  const paths = [...source.matchAll(/pdfUrl:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.equal(paths.length, 10);
  for (const path of paths) {
    assert.ok(existsSync(new URL("../public" + path, import.meta.url)), path);
  }
  assert.equal(existsSync(new URL("../public/screenplay-data", import.meta.url)), false);
});
