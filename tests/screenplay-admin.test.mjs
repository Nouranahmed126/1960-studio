import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const reader = readFileSync(new URL("../app/screenplay-section.tsx", import.meta.url), "utf8");
const manager = readFileSync(new URL("../app/screenplay-admin/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/screenplay-section.module.css", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261129021828_supervisor_site_editor_and_screenplay_manager.sql", import.meta.url), "utf8");

test("screenplay cards open original PDFs in a full-screen, in-page viewer", () => {
  assert.match(reader, /className={styles\.sceneToggle}/);
  assert.match(reader, /onClick=\{\(\) => setActiveId\(scene\.id\)\}/);
  assert.match(reader, /data-no-site-edit/);
  assert.match(reader, /className={styles\.viewerBackdrop}/);
  assert.match(reader, /createPortal\(/);
  assert.match(reader, /data-pdf-scroll/);
  assert.match(reader, /const canvasWidth = Math\.max\(1, availableWidth - frameWidth\)/);\n  assert.match(reader, /root: scroll/);\n  assert.doesNotMatch(reader, /scrollHeight - frameHeight/);
  assert.match(reader, /setZoom/);
  assert.match(reader, /ملاءمة الشاشة/);
  assert.match(reader, /screenplay_scenes/);
  assert.doesNotMatch(reader, /target="_blank"|download=|window\.open|طباعة \/ حفظ PDF|تحميل PDF الأصلي|footerNote|تُعرض صفحات ملفات PDF الأصلية داخل الموقع/);
  assert.match(css, /sceneFrameForward/);
  assert.match(css, /sceneFrameReverse/);
  assert.match(css, /viewerScroll[\s\S]*?flex: 1 1 0/);
  assert.match(css, /height: 100dvh/);
  assert.match(css, /box-shadow: none !important/);
});


test("PDF pages keep their natural height and use vertical scrolling instead of height-based shrinking", () => {
  assert.match(reader, /const canvasWidth = Math\.max\(1, availableWidth - frameWidth\)/);
  assert.doesNotMatch(reader, /scrollHeight - frameHeight/);
  assert.match(reader, /root: scroll/);
  assert.match(reader, /aspectRatio: pageRatio/);
  assert.match(css, /PDF pages follow their intrinsic proportions and scroll naturally[\\s\\S]*?\\.viewerScroll \\{[\\s\\S]*?height: auto;[\\s\\S]*?overflow-y: auto;/);
  assert.match(css, /\\.pdfPage \\{[\\s\\S]*?height: auto;[\\s\\S]*?overflow: visible;/);
  assert.match(css, /\\.pdfCanvasFrame \\{[\\s\\S]*?height: auto;[\\s\\S]*?overflow: visible;/);
  assert.match(css, /\\.pdfCanvas \\{[\\s\\S]*?height: auto;/);
});

test("tiny English guide labels sit above the cards without changing their clickable interiors", () => {
  assert.match(reader, /const guideLabel = scene\.category === "opening"[\s\S]*?"OPENING SCENE"[\s\S]*?"SCENE " \+ String\(index\)\.padStart\(2, "0"\)/);
  assert.match(reader, /<div className=\{styles\.sceneItem\} key=\{scene\.id\}>[\s\S]*?<span className=\{styles\.sceneMicroLabel\}[\s\S]*?<article className=\{styles\.sceneCard\}>/);
  assert.match(css, /\.sceneMicroLabel[\s\S]*?text-align: right/);
  assert.match(css, /\.sceneItem[\s\S]*?gap: 4px/);
});

test("scene ordering always places the ending before transition shots", () => {
  assert.match(reader, /categoryRank/);
  assert.match(manager, /categoryOrder: SceneCategory\[\] = \["opening", "scene", "ending", "transition"\]/);
  assert.match(manager, /moveWithinCategory/);
  assert.match(manager, /onPointerDown/);
  assert.match(manager, /اللقطة الانتقالية الجديدة ستظهر تلقائيًا/);
});

test("supervisor can edit scene metadata, replace PDFs, and add new PDFs", () => {
  assert.match(manager, /app_role/);
  assert.match(manager, /approval_status/);
  assert.match(manager, /uploadPdf/);
  assert.match(manager, /replacePdf/);
  assert.match(manager, /countPdfPages/);
  assert.match(manager, /screenplay-pdfs/);
  assert.match(manager, /حفظ كل التعديلات والترتيب/);
});

test("screenplay tables and file bucket are explicitly protected by supervisor RLS", () => {
  assert.match(migration, /alter table public\.screenplay_scenes enable row level security/);
  assert.match(migration, /alter table public\.site_text_overrides enable row level security/);
  assert.match(migration, /grant select on table public\.screenplay_scenes to anon, authenticated/);
  assert.match(migration, /grant select on table public\.site_text_overrides to anon, authenticated/);
  assert.match(migration, /public\.is_supervisor\(\)/);
  assert.match(migration, /Supervisors upload screenplay PDF files/);
});
