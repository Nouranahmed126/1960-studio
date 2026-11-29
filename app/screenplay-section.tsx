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
  { id: "opening", number: "00", label: "OPENING SEQUENCE", title: "الافتتاحية — الاستغماية", pages: 9, kind: "افتتاحية", pdfUrl: "https://drive.google.com/file/d/1k9A54mDVMhpdmgmHbFUv-OS4rORkMaLH/view?usp=drivesdk" },
  { id: "scene-01", number: "01", label: "SCENE 01", title: "المشهد الأول بعد التتر — الكوميدي", pages: 9, kind: "المشهد الأول", pdfUrl: "https://drive.google.com/file/d/1rz0G-1RUHIR9LkKz4yMfvX5234zauTLR/view?usp=drivesdk" },
  { id: "scene-03", number: "02", label: "SCENE 02", title: "وصول عمر", pages: 10, kind: "المشهد الثاني", pdfUrl: "https://drive.google.com/file/d/1KNgZmK0oSp_FoYvApGk8tAfJYZU_iqAu/view?usp=drivesdk" },
  { id: "scene-04", number: "03", label: "SCENE 03", title: "صندوق الذكريات", pages: 6, kind: "المشهد الثالث", pdfUrl: "https://drive.google.com/file/d/1R2WcZLjZFOgerEUJAIqz2U9IfSPKlREV/view?usp=drivesdk" },
  { id: "scene-05", number: "04", label: "SCENE 04", title: "الصراع الدرامي", pages: 20, kind: "المشهد الرابع", pdfUrl: "https://drive.google.com/file/d/1ALx7qfcMHyGJmvVezQ2Wgnb5wladu41w/view?usp=drivesdk" },
  { id: "scene-06", number: "05", label: "SCENE 05", title: "الدخول للوثائقي", pages: 7, kind: "المشهد الخامس", pdfUrl: "https://drive.google.com/file/d/1O_BjZXYbjXVXiXTt7gaav_YIA3i9UA9f/view?usp=drivesdk" },
  { id: "scene-07", number: "06", label: "SCENE 06", title: "صلاة الجمعة", pages: 4, kind: "المشهد السادس", pdfUrl: "https://drive.google.com/file/d/1Y7pZ8OjMMd5xYwwQTzC-KGpKi1SZLiCN/view?usp=drivesdk" },
  { id: "scene-08", number: "07", label: "SCENE 07", title: "التجمع العائلي — لمة الجمعة", pages: 5, kind: "المشهد السابع", pdfUrl: "https://drive.google.com/file/d/1IrD6Fg9kheuEfxSi3w4EgR5O7MeLNrRO/view?usp=drivesdk" },
  { id: "transition-01", number: "T1", label: "TRANSITION 01", title: "الضفيرة", pages: 3, kind: "لقطة انتقالية", pdfUrl: "https://drive.google.com/file/d/1ovY6La7i1G8hBES3mJQoD1Dlrr9hFcwb/view?usp=drivesdk" },
  { id: "ending", number: "END", label: "THE END", title: "مشهد النهاية", pages: 6, kind: "النهاية", pdfUrl: "https://drive.google.com/file/d/1GY9RqxdExNENj3zvELONO33m8KAwHtqT/view?usp=drivesdk" },
];

function renderScriptLine(line: string, key: string): ReactNode {
  const value = line.trim();
  if (!value) return null;

  const dialogue = value.match(/^(.{1,32}?)\\s*[:：]\\s*(.*)$/u);
  const excludedSpeaker = /^(?:الهدف|داخلي|خارجي|لقطة|اللقطة|المشهد|مشهد|صباح|مساء|نهار|عصر|قطع|سواد)/u;
  if (dialogue && !excludedSpeaker.test(dialogue[1].trim())) {
    return (
      <p className={styles.dialogueLine} dir="rtl" lang="ar" key={key}>
        <strong>{dialogue[1].trim()}</strong>
        {dialogue[2].trim() && <span>{dialogue[2].trim()}</span>}
      </p>
    );
  }

  const speakerOnly = /^(?:حسن|فريدة|عمر|أحد أفراد العائلة|أحد أفراد العيلة|صوت حسن)(?:\\s*\\([^)]*\\))?$/u.test(value);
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
        <span>10 SCENES</span><i aria-hidden="true" /><span>79 PAGES</span><i aria-hidden="true" /><span>ORIGINAL PDFS</span>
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
                          <a
                            className={styles.downloadButton}
                            href={scene.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={"تحميل PDF الأصلي: " + scene.title}
                          >
                            تحميل PDF الأصلي ↗
                          </a>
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
        النص الكامل محفوظ كما ورد في الملفات الأصلية، ويمكن فتح ملف PDF الأصلي لكل مشهد من زر التحميل.
      </p>
    </section>
  );
}
