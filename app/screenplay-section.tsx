"use client";

import { useEffect, useState, type ReactNode } from "react";
import styles from "./screenplay-section.module.css";

type SceneData = {
  id: string;
  title: string;
  label: string;
  category: string;
  pageCount: number;
  pages: string[][];
};

const sceneIndex = [
  { id: "opening", number: "00", label: "OPENING SEQUENCE", title: "الافتتاحية — الاستغماية", pages: 9, kind: "افتتاحية", pdfUrl: "/screenplay-pdfs/00-opening-sequence.pdf" },
  { id: "scene-01", number: "01", label: "SCENE 01", title: "المشهد الأول بعد التتر — الكوميدي", pages: 9, kind: "المشهد الأول", pdfUrl: "/screenplay-pdfs/01-scene-01-comedy.pdf" },
  { id: "scene-03", number: "03", label: "SCENE 03", title: "وصول عمر", pages: 10, kind: "المشهد الثالث", pdfUrl: "/screenplay-pdfs/03-omar-arrival.pdf" },
  { id: "scene-04", number: "04", label: "SCENE 04", title: "صندوق الذكريات", pages: 6, kind: "المشهد الرابع", pdfUrl: "/screenplay-pdfs/04-memory-box.pdf" },
  { id: "scene-05", number: "05", label: "SCENE 05", title: "الصراع الدرامي", pages: 20, kind: "المشهد الخامس", pdfUrl: "/screenplay-pdfs/05-dramatic-conflict.pdf" },
  { id: "scene-06", number: "06", label: "SCENE 06", title: "الدخول للوثائقي", pages: 7, kind: "المشهد السادس", pdfUrl: "/screenplay-pdfs/06-documentary-entry.pdf" },
  { id: "scene-07", number: "07", label: "SCENE 07", title: "صلاة الجمعة", pages: 4, kind: "المشهد السابع", pdfUrl: "/screenplay-pdfs/07-friday-prayer.pdf" },
  { id: "scene-08", number: "08", label: "SCENE 08", title: "التجمع العائلي — لمة الجمعة", pages: 5, kind: "المشهد الثامن", pdfUrl: "/screenplay-pdfs/08-friday-family-gathering.pdf" },
  { id: "transition-01", number: "T1", label: "TRANSITION 01", title: "الضفيرة", pages: 3, kind: "لقطة انتقالية", pdfUrl: "/screenplay-pdfs/T1-braid-transition.pdf" },
  { id: "ending", number: "END", label: "THE END", title: "مشهد النهاية", pages: 6, kind: "النهاية", pdfUrl: "/screenplay-pdfs/END-final-scene.pdf" },
];

function renderScriptLine(line: string, key: string): ReactNode {
  const value = line.trim();
  if (!value) return null;

  const dialogue = value.match(/^(.{1,32}?)\s*[:：]\s*(.*)$/u);
  const excludedSpeaker = /^(?:الهدف|داخلي|خارجي|لقطة|اللقطة|المشهد|مشهد|صباح|مساء|نهار|عصر|قطع|سواد)/u;
  if (dialogue && !excludedSpeaker.test(dialogue[1].trim())) {
    return (
      <p className={styles.dialogueLine} dir="rtl" lang="ar" key={key}>
        <strong>{dialogue[1].trim()}</strong>
        {dialogue[2].trim() && <span>{dialogue[2].trim()}</span>}
      </p>
    );
  }

  const speakerOnly = /^(?:حسن|فريدة|عمر|أحد أفراد العائلة|أحد أفراد العيلة|صوت حسن)(?:\s*\([^)]*\))?$/u.test(value);
  if (speakerOnly) {
    return <p className={styles.speakerOnly} dir="rtl" lang="ar" key={key}>{value}</p>;
  }

  const direction = /^(?:داخلي|خارجي|لقطة|اللقطة|المشهد|مشهد|الهدف|صباح|مساء|نهارا|نهار|عصر|سواد|قطع|1960)/u.test(value);
  return (
    <p
      className={direction ? styles.directionLine : styles.actionLine}
      dir="rtl"
      lang="ar"
      key={key}
    >
      {value}
    </p>
  );
}

export default function ScreenplaySection() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sceneData, setSceneData] = useState<SceneData[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!activeId || sceneData) return;

    let current = true;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const parts = await Promise.all(
          Array.from({ length: 6 }, async (_, index) => {
            const filename = "/screenplay-data/part-" + String(index).padStart(2, "0") + ".txt";
            const response = await fetch(filename, { cache: "force-cache" });
            if (!response.ok) throw new Error("screenplay-part-unavailable");
            return response.text();
          })
        );

        const encoded = parts.join("").trim();
        const binary = atob(encoded);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) {
          bytes[index] = binary.charCodeAt(index);
        }

        if (typeof DecompressionStream === "undefined") {
          throw new Error("compressed-data-not-supported");
        }
        const compressedStream = new Blob([bytes]).stream();
        const decompressed = compressedStream.pipeThrough(new DecompressionStream("gzip"));
        const text = await new Response(decompressed).text();
        const parsed = JSON.parse(text) as SceneData[];
        if (current) setSceneData(parsed);
      } catch {
        if (current) setLoadError(true);
      } finally {
        if (current) setLoading(false);
      }
    };

    void load();
    return () => { current = false; };
  }, [activeId, sceneData, retry]);

  const activeScene = sceneData?.find((scene) => scene.id === activeId) ?? null;

  return (
    <section className={styles.section} aria-labelledby="screenplay-heading" dir="ltr">
      <div className={styles.header}>
        <div className={styles.headerCopy}>
          <span className={styles.kicker}>THE STORY · SCENE BY SCENE</span>
          <h2 id="screenplay-heading" className={styles.heading}>1960 — THE COMPLETE SCREENPLAY</h2>
          <p className={styles.description} dir="rtl">
            كل مشاهد الفيلم في مكان واحد؛ افتح أي مشهد واقرأ السيناريو بتنسيق واضح ومريح على الموبايل.
          </p>
        </div>
        <div className={styles.filmStamp} aria-hidden="true">
          <span>1960</span>
          <small>ORIGINAL SCRIPT</small>
        </div>
      </div>

      <div className={styles.stats} aria-label="Screenplay contents">
        <span>10 FILES</span><i aria-hidden="true" /><span>79 PAGES</span><i aria-hidden="true" /><span>FULL TEXT</span>
      </div>

      <div className={styles.sceneGrid}>
        {sceneIndex.map((scene) => {
          const isOpen = activeId === scene.id;
          return (
            <article className={styles.sceneCard + (isOpen ? " " + styles.isOpen : "")} key={scene.id}>
              <button
                type="button"
                className={styles.sceneToggle}
                aria-expanded={isOpen}
                aria-controls={"screenplay-reader-" + scene.id}
                onClick={() => setActiveId(isOpen ? null : scene.id)}
              >
                <span className={styles.sceneNumber}>{scene.number}</span>
                <span className={styles.sceneCopy} dir="rtl">
                  <small>{scene.label}</small>
                  <strong>{scene.title}</strong>
                  <em>{scene.pages} صفحات · {scene.kind}</em>
                </span>
                <span className={styles.openIcon} aria-hidden="true">{isOpen ? "−" : "+"}</span>
              </button>

              <div className={styles.downloadRow}>
                <a
                  className={styles.downloadButton}
                  href={scene.pdfUrl}
                  download
                  aria-label={"تحميل ملف PDF الأصلي: " + scene.title}
                >
                  <span aria-hidden="true">↓</span>
                  <span>تحميل PDF الأصلي</span>
                </a>
              </div>

              {isOpen && (
                <div className={styles.reader} id={"screenplay-reader-" + scene.id} role="region" aria-label={"قراءة " + scene.title}>
                  {loading && !activeScene && (
                    <div className={styles.loading} role="status">جارٍ تجهيز صفحات السيناريو…</div>
                  )}
                  {loadError && (
                    <div className={styles.error} role="alert">
                      تعذر تحميل صفحات السيناريو. حاول مرة أخرى.
                      <button type="button" onClick={() => { setLoadError(false); setRetry((value) => value + 1); }}>
                        إعادة المحاولة
                      </button>
                    </div>
                  )}
                  {activeScene && (
                    <>
                      <div className={styles.readerToolbar}>
                        <span dir="rtl">النص الكامل · {activeScene.pageCount} صفحات</span>
                        <div className={styles.readerActions}>
                          <button type="button" className={styles.printButton} onClick={() => window.print()}>
                            طباعة / حفظ PDF
                          </button>
                          <button type="button" className={styles.closeButton} onClick={() => setActiveId(null)}>
                            إغلاق القراءة
                          </button>
                        </div>
                      </div>
                      <div className={styles.pageStack}>
                        {activeScene.pages.map((lines, pageIndex) => (
                          <article className={styles.scriptPage} key={activeScene.id + "-page-" + pageIndex}>
                            <header className={styles.pageHeader}>
                              <span>1960 · SCREENPLAY</span>
                              <strong>PAGE {String(pageIndex + 1).padStart(2, "0")} / {String(activeScene.pageCount).padStart(2, "0")}</strong>
                            </header>
                            <div className={styles.scriptLines}>
                              {lines.length > 0
                                ? lines.map((line, lineIndex) => renderScriptLine(line, activeScene.id + "-" + pageIndex + "-" + lineIndex))
                                : <p className={styles.emptyPage} dir="rtl">لا يوجد نص قابل للاستخراج من هذه الصفحة في الملف الأصلي.</p>}
                            </div>
                          </article>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <p className={styles.footerNote} dir="rtl">
        تُعرض الصفحات كنص منسق داخل الموقع بدل عارض PDF؛ ويمكن حفظ المشهد المفتوح كملف PDF من زر الطباعة.
      </p>
    </section>
  );
}
