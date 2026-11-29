"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import styles from "./screenplay-section.module.css";

type PdfRenderTask = ReturnType<PDFPageProxy["render"]>;

type SceneInfo = {
  id: string;
  number: string;
  label: string;
  title: string;
  pages: number;
  kind: string;
  pdfUrl: string;
};

const sceneIndex: SceneInfo[] = [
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

// PDF.js is imported inside the client effect so Next.js never evaluates browser rendering APIs during server prerendering.

function PdfCanvasPage({
  pdfDocument,
  pageNumber,
  pageCount,
  sourceUrl,
}: {
  pdfDocument: PdfDocumentProxy;
  pageNumber: number;
  pageCount: number;
  sourceUrl: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pageRatio, setPageRatio] = useState(210 / 297);
  const [pageError, setPageError] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let mounted = true;
    let isNearViewport = false;
    let renderGeneration = 0;
    let renderTask: PdfRenderTask | null = null;
    let lastWidth = container.clientWidth;

    const clearCanvas = () => {
      renderGeneration += 1;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // A completed render task does not need further cancellation.
        }
        renderTask = null;
      }
      canvas.width = 0;
      canvas.height = 0;
    };

    const renderPage = async () => {
      const generation = ++renderGeneration;
      const cssWidth = container.clientWidth;
      if (!isNearViewport || cssWidth < 1) return;

      try {
        const page = await pdfDocument.getPage(pageNumber);
        if (!mounted || !isNearViewport || generation !== renderGeneration) return;

        const baseViewport = page.getViewport({ scale: 1 });
        setPageRatio(baseViewport.width / baseViewport.height);

        const viewport = page.getViewport({ scale: cssWidth / baseViewport.width });
        const outputScale = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2.5);

        canvas.width = Math.ceil(viewport.width * outputScale);
        canvas.height = Math.ceil(viewport.height * outputScale);

        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("canvas-context-unavailable");

        const task = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: outputScale > 1
            ? [outputScale, 0, 0, outputScale, 0, 0]
            : undefined,
          background: "rgb(255, 255, 255)",
        });
        renderTask = task;
        await task.promise;

        if (mounted && generation === renderGeneration) setPageError(false);
      } catch (error) {
        const cancelled = error instanceof Error && error.name === "RenderingCancelledException";
        if (!cancelled && mounted && generation === renderGeneration) setPageError(true);
      } finally {
        if (generation === renderGeneration) renderTask = null;
      }
    };

    const handleResize = () => {
      const nextWidth = container.clientWidth;
      if (Math.abs(nextWidth - lastWidth) < 1) return;
      lastWidth = nextWidth;
      if (isNearViewport) {
        clearCanvas();
        void renderPage();
      }
    };

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              isNearViewport = true;
              void renderPage();
            } else {
              isNearViewport = false;
              clearCanvas();
            }
          }
        },
        { rootMargin: "1000px 0px" },
      );
      intersectionObserver.observe(container);
    } else {
      isNearViewport = true;
      void renderPage();
    }

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
    } else {
      window.addEventListener("resize", handleResize);
    }

    return () => {
      mounted = false;
      intersectionObserver?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", handleResize);
      clearCanvas();
    };
  }, [pdfDocument, pageNumber]);

  return (
    <article className={styles.pdfPage}>
      <header className={styles.pageHeader}>
        <span>1960 · ORIGINAL PDF</span>
        <strong>
          PAGE {String(pageNumber).padStart(2, "0")} / {String(pageCount).padStart(2, "0")}
        </strong>
      </header>
      <div
        ref={containerRef}
        className={styles.pdfCanvasFrame}
        style={{ aspectRatio: pageRatio }}
      >
        <canvas
          ref={canvasRef}
          className={styles.pdfCanvas}
          aria-label={"صفحة " + pageNumber + " من " + pageCount}
        />
        {pageError && (
          <div className={styles.pageRenderError} role="alert">
            تعذر عرض هذه الصفحة.
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer">افتح ملف PDF الأصلي</a>
          </div>
        )}
      </div>
    </article>
  );
}

function PdfReader({
  scene,
  onClose,
}: {
  scene: SceneInfo;
  onClose: () => void;
}) {
  const [pdfDocument, setPdfDocument] = useState<PdfDocumentProxy | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    setPdfDocument(null);

    let destroyLoadingTask: (() => Promise<void>) | null = null;

    void import("pdfjs-dist/legacy/build/pdf.mjs")
      .then((pdfjsLib) => {
        if (!active) return;
        // The matching worker is copied from the pinned package during postinstall.
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
        const loadingTask = pdfjsLib.getDocument({
          url: scene.pdfUrl,
          isEvalSupported: false,
        });
        destroyLoadingTask = () => loadingTask.destroy();

        return loadingTask.promise
          .then((documentProxy) => {
            if (!active) return;
            setPdfDocument(documentProxy);
            setLoading(false);
          })
          .catch(() => {
            if (!active) return;
            setLoading(false);
            setLoadError(true);
          });
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
        setLoadError(true);
      });

    return () => {
      active = false;
      if (destroyLoadingTask) void destroyLoadingTask();
    };
  }, [scene.pdfUrl, retry]);

  const openOriginalForPrint = () => {
    const link = document.createElement("a");
    link.href = scene.pdfUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
  };

  return (
    <div
      className={styles.reader}
      id={"screenplay-reader-" + scene.id}
      role="region"
      aria-label={"قراءة " + scene.title}
    >
      {loading && (
        <div className={styles.loading} role="status">
          جارٍ فتح صفحات ملف السيناريو الأصلي…
        </div>
      )}

      {loadError && (
        <div className={styles.error} role="alert">
          تعذر فتح ملف السيناريو. تأكد من الاتصال ثم حاول مرة أخرى.
          <button
            type="button"
            onClick={() => {
              setLoadError(false);
              setRetry((value) => value + 1);
            }}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {pdfDocument && (
        <>
          <div className={styles.readerToolbar}>
            <span dir="rtl">عرض ملف PDF الأصلي · {pdfDocument.numPages} صفحات</span>
            <div className={styles.readerActions}>
              <button type="button" className={styles.printButton} onClick={openOriginalForPrint}>
                طباعة / حفظ PDF
              </button>
              <button type="button" className={styles.closeButton} onClick={onClose}>
                إغلاق القراءة
              </button>
            </div>
          </div>

          <div className={styles.pageStack}>
            {Array.from({ length: pdfDocument.numPages }, (_, index) => (
              <PdfCanvasPage
                key={scene.id + "-pdf-page-" + index}
                pdfDocument={pdfDocument}
                pageNumber={index + 1}
                pageCount={pdfDocument.numPages}
                sourceUrl={scene.pdfUrl}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function ScreenplaySection() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeScene = sceneIndex.find((scene) => scene.id === activeId) ?? null;

  return (
    <section className={styles.section} aria-labelledby="screenplay-heading" dir="ltr">
      <div className={styles.header}>
        <div className={styles.headerCopy}>
          <span className={styles.kicker}>THE STORY · SCENE BY SCENE</span>
          <h2 id="screenplay-heading" className={styles.heading}>1960 — THE COMPLETE SCREENPLAY</h2>
          <p className={styles.description} dir="rtl">
            كل مشاهد الفيلم في مكان واحد؛ افتح أي مشهد لعرض صفحاته الأصلية بوضوح تام على الموبايل.
          </p>
        </div>
        <div className={styles.filmStamp} aria-hidden="true">
          <span>1960</span>
          <small>ORIGINAL SCRIPT</small>
        </div>
      </div>

      <div className={styles.stats} aria-label="Screenplay contents">
        <span>10 FILES</span><i aria-hidden="true" /><span>79 PAGES</span><i aria-hidden="true" /><span>ORIGINAL PDF</span>
      </div>

      <div className={styles.sceneGrid}>
        {sceneIndex.map((scene) => {
          const isOpen = activeId === scene.id;
          return (
            <article
              className={styles.sceneCard + (isOpen ? " " + styles.isOpen : "")}
              key={scene.id}
            >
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
                <PdfReader
                  key={scene.id}
                  scene={scene}
                  onClose={() => setActiveId(null)}
                />
              )}
            </article>
          );
        })}
      </div>

      <p className={styles.footerNote} dir="rtl">
        تُعرض صفحات ملفات PDF الأصلية مباشرة دون استخراج النصوص أو تحويلها إلى HTML.
      </p>
    </section>
  );
}
