"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { getPublicSupabase } from "../lib/supabase-browser";
import styles from "./screenplay-section.module.css";

type PdfRenderTask = ReturnType<PDFPageProxy["render"]>;
type SceneCategory = "opening" | "scene" | "ending" | "transition";
type SceneTheme = "lavender" | "ivory" | "purple" | "gold";

type SceneInfo = {
  id: string;
  number: string;
  label: string;
  title: string;
  pages: number;
  kind: string;
  pdfUrl: string;
  category: SceneCategory;
  theme: SceneTheme;
  displayOrder: number;
};

const fallbackScenes: SceneInfo[] = [
  { id: "opening", number: "01", label: "SCENE 01", title: "الهوك — لعبة الاستغماية", pages: 9, kind: "المشهد الأول", category: "opening", pdfUrl: "/screenplay-pdfs/00-opening-sequence.pdf", theme: "lavender", displayOrder: 0 },
  { id: "scene-01", number: "02", label: "SCENE 02", title: "المشهد الكوميدي", pages: 9, kind: "المشهد الثاني", category: "scene", pdfUrl: "/screenplay-pdfs/01-scene-01-comedy.pdf", theme: "lavender", displayOrder: 1 },
  { id: "scene-03", number: "03", label: "SCENE 03", title: "وصول عمر", pages: 10, kind: "المشهد الثالث", category: "scene", pdfUrl: "/screenplay-pdfs/03-omar-arrival.pdf", theme: "lavender", displayOrder: 2 },
  { id: "scene-04", number: "04", label: "SCENE 04", title: "صندوق الذكريات", pages: 6, kind: "المشهد الرابع", category: "scene", pdfUrl: "/screenplay-pdfs/04-memory-box.pdf", theme: "lavender", displayOrder: 3 },
  { id: "scene-05", number: "05", label: "SCENE 05", title: "الصراع الدرامي", pages: 20, kind: "المشهد الخامس", category: "scene", pdfUrl: "/screenplay-pdfs/05-dramatic-conflict.pdf", theme: "lavender", displayOrder: 4 },
  { id: "scene-06", number: "06", label: "SCENE 06", title: "الدخول للوثائقي", pages: 7, kind: "المشهد السادس", category: "scene", pdfUrl: "/screenplay-pdfs/06-documentary-entry.pdf", theme: "lavender", displayOrder: 5 },
  { id: "scene-07", number: "07", label: "SCENE 07", title: "صلاة الجمعة", pages: 4, kind: "المشهد السابع", category: "scene", pdfUrl: "/screenplay-pdfs/07-friday-prayer.pdf", theme: "lavender", displayOrder: 6 },
  { id: "scene-08", number: "08", label: "SCENE 08", title: "التجمع العائلي — لمة الجمعة", pages: 5, kind: "المشهد الثامن", category: "scene", pdfUrl: "/screenplay-pdfs/08-friday-family-gathering.pdf", theme: "lavender", displayOrder: 7 },
  { id: "ending", number: "09", label: "SCENE 09", title: "نهاية لعبة الاستغماية", pages: 6, kind: "المشهد التاسع", category: "ending", pdfUrl: "/screenplay-pdfs/END-final-scene.pdf", theme: "lavender", displayOrder: 8 },
  { id: "transition-01", number: "10", label: "TRANSITION 01", title: "الضفيرة", pages: 3, kind: "لقطة انتقالية", category: "transition", pdfUrl: "/screenplay-pdfs/T1-braid-transition.pdf", theme: "lavender", displayOrder: 9 },
  { id: "transition-02", number: "11", label: "TRANSITION 02", title: "مشوار السوق", pages: 5, kind: "لقطة انتقالية", category: "transition", pdfUrl: "/screenplay-pdfs/T2-market-walk.pdf", theme: "lavender", displayOrder: 10 },
  { id: "transition-03", number: "12", label: "TRANSITION 03", title: "حتة صغيرة", pages: 3, kind: "لقطة انتقالية", category: "transition", pdfUrl: "/screenplay-pdfs/T3-small-piece.pdf", theme: "lavender", displayOrder: 11 },
];

const themeStyles: Record<SceneTheme, { background: string; text: string; muted: string }> = {
  lavender: { background: "#f1e9f7", text: "#432a52", muted: "#806c8b" },
  ivory: { background: "#fff8e8", text: "#432a52", muted: "#806c65" },
  purple: { background: "#604574", text: "#fffaf2", muted: "#eadcf1" },
  gold: { background: "#f0e0b9", text: "#432a52", muted: "#806536" },
};

const categoryRank: Record<SceneCategory, number> = {
  opening: 0,
  scene: 1,
  ending: 2,
  transition: 3,
};

function applySceneDisplayDefaults(items: SceneInfo[]) {
  return items.map((scene) => {
    if (
      scene.id === "opening" &&
      scene.number === "01" &&
      scene.label === "OPENING SEQUENCE" &&
      scene.title === "الافتتاحية — الاستغماية" &&
      scene.kind === "افتتاحية"
    ) {
      return { ...scene, label: "SCENE 01", title: "الهوك — لعبة الاستغماية", kind: "المشهد الأول" };
    }
    if (
      scene.id === "scene-01" &&
      scene.number === "02" &&
      scene.label === "SCENE 02" &&
      scene.title === "المشهد الثاني— الكوميدي بعد التتر"
    ) {
      return { ...scene, title: "المشهد الكوميدي", kind: "المشهد الثاني" };
    }
    if (
      scene.id === "ending" &&
      scene.number === "END" &&
      scene.label === "THE END" &&
      scene.title === "مشهد النهاية" &&
      scene.kind === "النهاية"
    ) {
      return { ...scene, number: "09", label: "SCENE 09", title: "نهاية لعبة الاستغماية", kind: "المشهد التاسع" };
    }
    if (scene.id === "transition-01" && scene.number === "T1" && scene.label === "TRANSITION 01") {
      return { ...scene, number: "10" };
    }
    if (scene.id === "transition-02" && scene.number === "T2" && scene.label === "TRANSITION 02") {
      return { ...scene, number: "11" };
    }
    return scene;
  });
}

function sortScenes(items: SceneInfo[]) {
  return [...items].sort((a, b) =>
    categoryRank[a.category] - categoryRank[b.category] || a.displayOrder - b.displayOrder,
  );
}

// PDF.js renders each original page directly, fitted to the available mobile viewport.
function PdfCanvasPage({
  pdfDocument,
  pageNumber,
  pageCount,
  zoom,
}: {
  pdfDocument: PDFDocumentProxy;
  pageNumber: number;
  pageCount: number;
  zoom: number;
}) {
  const articleRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pageRatio, setPageRatio] = useState(210 / 297);
  const [pageWidth, setPageWidth] = useState<number | null>(null);
  const [pageError, setPageError] = useState(false);

  // Calculate the actual page width from both available dimensions, not width alone.
  useEffect(() => {
    const article = articleRef.current;
    const container = containerRef.current;
    const scroll = container?.closest("[data-pdf-scroll]") as HTMLElement | null;
    if (!article || !container || !scroll) return;

    let active = true;
    let measureGeneration = 0;
    const px = (value: string) => Number.parseFloat(value) || 0;

    const measurePage = async () => {
      const generation = ++measureGeneration;
      try {
        const page = await pdfDocument.getPage(pageNumber);
        if (!active || generation !== measureGeneration) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const scrollStyle = window.getComputedStyle(scroll);
        const articleStyle = window.getComputedStyle(article);
        const pageHeader = article.querySelector("header");
        const headerStyle = pageHeader ? window.getComputedStyle(pageHeader) : null;
        const pageStack = scroll.querySelector("[data-pdf-page-stack]") as HTMLElement | null;

        const scrollWidth = Math.max(
          1,
          scroll.clientWidth - px(scrollStyle.paddingLeft) - px(scrollStyle.paddingRight),
        );
        const scrollHeight = Math.max(
          1,
          scroll.clientHeight - px(scrollStyle.paddingTop) - px(scrollStyle.paddingBottom),
        );
        const availableWidth = Math.min(scrollWidth, pageStack?.clientWidth || scrollWidth);

        const frameWidth =
          px(articleStyle.paddingLeft) +
          px(articleStyle.paddingRight) +
          px(articleStyle.borderLeftWidth) +
          px(articleStyle.borderRightWidth);
        const frameHeight =
          px(articleStyle.paddingTop) +
          px(articleStyle.paddingBottom) +
          px(articleStyle.borderTopWidth) +
          px(articleStyle.borderBottomWidth) +
          (pageHeader?.offsetHeight || 0) +
          px(headerStyle?.marginTop || "0") +
          px(headerStyle?.marginBottom || "0");

        const canvasWidth = Math.min(
          Math.max(1, availableWidth - frameWidth),
          Math.max(1, scrollHeight - frameHeight) * (baseViewport.width / baseViewport.height),
        );
        const nextWidth = Math.ceil(canvasWidth * zoom + frameWidth);

        setPageRatio(baseViewport.width / baseViewport.height);
        setPageWidth((current) =>
          current !== null && Math.abs(current - nextWidth) < 1 ? current : nextWidth,
        );
      } catch {
        if (active) setPageError(true);
      }
    };

    void measurePage();
    const resizeObserver = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => { void measurePage(); })
      : null;
    resizeObserver?.observe(scroll);
    window.addEventListener("resize", measurePage);
    window.visualViewport?.addEventListener("resize", measurePage);

    return () => {
      active = false;
      measureGeneration += 1;
      resizeObserver?.disconnect();
      window.removeEventListener("resize", measurePage);
      window.visualViewport?.removeEventListener("resize", measurePage);
    };
  }, [pdfDocument, pageNumber, zoom]);

  // Render at the measured CSS width while retaining a high-resolution canvas.
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || pageWidth === null) return;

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
          // A completed render task does not need cancellation.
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
        const viewport = page.getViewport({ scale: cssWidth / baseViewport.width });
        const requestedScale = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
        const maxCanvasPixels = 12_000_000;
        const pixelBudgetScale = Math.sqrt(
          maxCanvasPixels / (viewport.width * viewport.height),
        );
        const outputScale = Math.max(1, Math.min(requestedScale, pixelBudgetScale));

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
        { rootMargin: "650px 0px" },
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
  }, [pdfDocument, pageNumber, pageWidth]);

  return (
    <article
      ref={articleRef}
      className={styles.pdfPage}
      style={{ width: pageWidth === null ? "100%" : pageWidth + "px" }}
    >
      <header className={styles.pageHeader}>
        <span>1960 · SCREENPLAY</span>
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
            تعذر عرض هذه الصفحة. أغلقي الملف ثم افتحيه مرة أخرى.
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
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [portalReady, setPortalReady] = useState(false);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!portalReady) return;
    const previousOverflow = document.body.style.overflow;
    const previousOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.overscrollBehavior = previousOverscroll;
    };
  }, [portalReady]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    setPdfDocument(null);

    let destroyLoadingTask: (() => Promise<void>) | null = null;

    void import("pdfjs-dist/legacy/build/pdf.mjs")
      .then((pdfjsLib) => {
        if (!active) return;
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

  if (!portalReady) return null;

  return createPortal(
    <div className={styles.viewerBackdrop} onClick={onClose} data-no-site-edit>
      <section
        className={styles.viewer}
        role="dialog"
        aria-modal="true"
        aria-label={"ملف PDF: " + scene.title}
        onClick={(event) => event.stopPropagation()}
      >
        <header className={styles.viewerToolbar}>
          <div className={styles.viewerTitle} dir="rtl">
            <strong>{scene.title}</strong>
            <small>{pdfDocument ? pdfDocument.numPages : scene.pages} صفحات · PDF</small>
          </div>
          <div className={styles.viewerControls}>
            <button type="button" aria-label="تصغير" onClick={() => setZoom((value) => Math.max(0.6, Math.round((value - 0.1) * 10) / 10))}>−</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" aria-label="تكبير" onClick={() => setZoom((value) => Math.min(2, Math.round((value + 0.1) * 10) / 10))}>+</button>
            <button type="button" onClick={() => setZoom(1)}>ملاءمة الشاشة</button>
            <button type="button" className={styles.viewerClose} onClick={onClose}>إغلاق القراءة</button>
          </div>
        </header>

        {loading && <div className={styles.loading} role="status">جارٍ فتح ملف PDF الأصلي…</div>}
        {loadError && (
          <div className={styles.error} role="alert">
            تعذر فتح الملف. تأكدي من الاتصال ثم حاولي مرة أخرى.
            <button type="button" onClick={() => { setLoadError(false); setRetry((value) => value + 1); }}>
              إعادة المحاولة
            </button>
          </div>
        )}

        {pdfDocument && (
          <div className={styles.viewerScroll} data-pdf-scroll>
            <div
              className={styles.pageStack}
              data-pdf-page-stack
              style={{ alignItems: zoom > 1 ? "flex-start" : "center" }}
            >
              {Array.from({ length: pdfDocument.numPages }, (_, index) => (
                <PdfCanvasPage
                  key={scene.id + "-pdf-page-" + index}
                  pdfDocument={pdfDocument}
                  pageNumber={index + 1}
                  pageCount={pdfDocument.numPages}
                  zoom={zoom}
                />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
}

export default function ScreenplaySection() {
  const [scenes, setScenes] = useState<SceneInfo[]>(fallbackScenes);
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeScene = scenes.find((scene) => scene.id === activeId) ?? null;

  useEffect(() => {
    let active = true;
    const db = getPublicSupabase();
    if (!db) return;

    void db
      .from("screenplay_scenes")
      .select("id,number,label,title,pages,kind,category,pdf_url,display_order,theme")
      .order("display_order")
      .then(({ data, error }) => {
        if (!active || error || !data?.length) return;
        const mapped = data.map((row) => ({
          id: row.id,
          number: row.number,
          label: row.label,
          title: row.title,
          pages: row.pages,
          kind: row.kind,
          pdfUrl: row.pdf_url,
          category: row.category as SceneCategory,
          theme: row.theme as SceneTheme,
          displayOrder: row.display_order,
        })) as SceneInfo[];
        setScenes(sortScenes(applySceneDisplayDefaults(mapped)));
      });

    return () => { active = false; };
  }, []);

  const pageCount = scenes.reduce((total, scene) => total + scene.pages, 0);

  return (
    <section className={styles.section} aria-labelledby="screenplay-heading" dir="ltr">
      <div className={styles.header}>
        <div className={styles.headerCopy}>
          <span className={styles.kicker}>THE STORY · SCENE BY SCENE</span>
          <h2 id="screenplay-heading" className={styles.heading}>1960 — THE COMPLETE SCREENPLAY</h2>
          <p className={styles.description} dir="rtl">
            كل مشاهد الفيلم في مكان واحد؛ اضغطي على أي بطاقة لفتح المشهد وقراءة الصفحات الأصلية والتكبير داخل الموقع.
          </p>
        </div>
        <div className={styles.filmStamp} aria-hidden="true">
          <span>1960</span>
          <small>ORIGINAL SCRIPT</small>
        </div>
      </div>

      <div className={styles.stats} aria-label="Screenplay contents">
        <span>{scenes.length} SCENES</span><i aria-hidden="true" /><span>{pageCount} PAGES</span><i aria-hidden="true" /><span>PDF VIEWER</span>
      </div>

      <div className={styles.sceneGrid}>
        {scenes.map((scene, index) => {
          const colors = themeStyles[scene.theme] ?? themeStyles.lavender;
          const sceneStyle = {
            "--scene-bg": colors.background,
            "--scene-text": colors.text,
            "--scene-muted": colors.muted,
          } as CSSProperties;
          const guideLabel = scene.category === "opening"
            ? "OPENING SCENE"
            : "SCENE " + String(index).padStart(2, "0");

          return (
            <div className={styles.sceneItem} key={scene.id}>
              <span className={styles.sceneMicroLabel} dir="ltr" aria-hidden="true">
                {guideLabel}
              </span>
              <article className={styles.sceneCard}>
                <button
                  type="button"
                  className={styles.sceneToggle}
                  style={sceneStyle}
                  data-no-site-edit
                  aria-label={"فتح ملف PDF: " + scene.title}
                  onClick={() => setActiveId(scene.id)}
                >
                  <span className={styles.sceneCopy} dir="rtl">
                    <small>{scene.category === "transition" ? `${scene.number} · ${scene.label}` : scene.label}</small>
                    <strong>{scene.title}</strong>
                    <em>{scene.kind}</em>
                  </span>
                </button>
              </article>
            </div>
          );
        })}
      </div>

      {activeScene && <PdfReader scene={activeScene} onClose={() => setActiveId(null)} />}
    </section>
  );
}
