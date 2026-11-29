"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { getAuthUser, getSupabase } from "../../lib/supabase-browser";
import styles from "./screenplay-admin.module.css";

type SceneCategory = "opening" | "scene" | "ending" | "transition";
type SceneTheme = "lavender" | "ivory" | "purple" | "gold";
type SceneRow = {
  id: string;
  number: string;
  label: string;
  title: string;
  pages: number;
  kind: string;
  category: SceneCategory;
  pdf_url: string;
  display_order: number;
  theme: SceneTheme;
};

type NewScene = {
  number: string;
  label: string;
  title: string;
  kind: string;
  category: SceneCategory;
  theme: SceneTheme;
};

const categoryOrder: SceneCategory[] = ["opening", "scene", "ending", "transition"];
const categoryLabels: Record<SceneCategory, string> = {
  opening: "الافتتاحية",
  scene: "المشاهد الرئيسية",
  ending: "مشهد النهاية",
  transition: "اللقطات الانتقالية",
};
const themeLabels: Record<SceneTheme, string> = {
  lavender: "لافندر فاتح",
  ivory: "عاجي",
  purple: "بنفسجي داكن",
  gold: "ذهبي هادئ",
};

const emptyNewScene: NewScene = {
  number: "13",
  label: "TRANSITION 04",
  title: "",
  kind: "لقطة انتقالية",
  category: "transition",
  theme: "lavender",
};

function normalizeScenes(items: SceneRow[]) {
  const sorted = [...items].sort((a, b) =>
    categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category) ||
    a.display_order - b.display_order,
  );
  return sorted.map((scene, index) => ({ ...scene, display_order: index }));
}

function moveWithinCategory(items: SceneRow[], fromId: string, toId: string) {
  const source = items.find((item) => item.id === fromId);
  const target = items.find((item) => item.id === toId);
  if (!source || !target || source.category !== target.category || fromId === toId) return items;

  const group = items
    .filter((item) => item.category === source.category)
    .sort((a, b) => a.display_order - b.display_order);
  const fromIndex = group.findIndex((item) => item.id === fromId);
  const toIndex = group.findIndex((item) => item.id === toId);
  if (fromIndex < 0 || toIndex < 0) return items;

  const reordered = [...group];
  const moved = reordered.splice(fromIndex, 1)[0];
  reordered.splice(toIndex, 0, moved);

  const orderMap = new Map(reordered.map((item, index) => [item.id, index]));
  const updated = items.map((item) => item.category === source.category
    ? { ...item, display_order: orderMap.get(item.id) ?? item.display_order }
    : item);
  return normalizeScenes(updated);
}

function moveBy(items: SceneRow[], id: string, offset: number) {
  const source = items.find((item) => item.id === id);
  if (!source) return items;
  const group = items.filter((item) => item.category === source.category).sort((a, b) => a.display_order - b.display_order);
  const index = group.findIndex((item) => item.id === id);
  const nextIndex = index + offset;
  if (nextIndex < 0 || nextIndex >= group.length) return items;
  return moveWithinCategory(items, id, group[nextIndex].id);
}

function storagePathFromUrl(url: string) {
  const marker = "/storage/v1/object/public/screenplay-pdfs/";
  const position = url.indexOf(marker);
  if (position < 0) return null;
  return decodeURIComponent(url.slice(position + marker.length).split("?")[0]);
}

async function countPdfPages(file: File) {
  const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
  });
  const pdf = await loadingTask.promise;
  const pages = pdf.numPages;
  await pdf.destroy();
  return pages;
}

async function uploadPdf(db: NonNullable<ReturnType<typeof getSupabase>>, id: string, file: File) {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("اختاري ملف PDF فقط.");
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = id + "/" + Date.now() + "-" + safeName;
  const { error } = await db.storage.from("screenplay-pdfs").upload(path, file, {
    contentType: "application/pdf",
    upsert: false,
    cacheControl: "3600",
  });
  if (error) throw new Error(error.message);
  const { data } = db.storage.from("screenplay-pdfs").getPublicUrl(path);
  return { path, url: data.publicUrl };
}

export default function ScreenplayAdminPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [scenes, setScenes] = useState<SceneRow[]>([]);
  const [newScene, setNewScene] = useState<NewScene>(emptyNewScene);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);
  const lastTargetRef = useRef<string | null>(null);

  async function loadScenes() {
    const db = getSupabase();
    if (!db) {
      setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
      return;
    }
    const { data, error } = await db
      .from("screenplay_scenes")
      .select("id,number,label,title,pages,kind,category,pdf_url,display_order,theme")
      .order("display_order");
    if (error) {
      setMessage("تعذر تحميل المشاهد: " + error.message);
      return;
    }
    setScenes(normalizeScenes((data ?? []) as SceneRow[]));
  }

  useEffect(() => {
    let active = true;
    async function checkAccess() {
      const db = getSupabase();
      if (!db) {
        if (active) setAllowed(false);
        return;
      }
      const { data: { user } } = await getAuthUser();
      if (!user) {
        window.location.replace("/login?next=/screenplay-admin");
        return;
      }
      const { data, error } = await db
        .from("profiles")
        .select("app_role,approval_status")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;
      const isAllowed = !error && data?.app_role === "supervisor" && data?.approval_status === "approved";
      setAllowed(isAllowed);
      if (isAllowed) await loadScenes();
    }
    void checkAccess();
    return () => { active = false; };
  }, []);

  function updateScene(id: string, patch: Partial<SceneRow>) {
    setScenes((current) => {
      const existing = current.find((scene) => scene.id === id);
      if (!existing) return current;
      let nextPatch = patch;
      if (patch.category && patch.category !== existing.category) {
        const targetGroup = current.filter((scene) => scene.category === patch.category);
        const nextOrder = targetGroup.length
          ? Math.max(...targetGroup.map((scene) => scene.display_order)) + 1
          : 0;
        nextPatch = { ...patch, display_order: nextOrder };
      }
      return normalizeScenes(current.map((scene) =>
        scene.id === id ? { ...scene, ...nextPatch } : scene,
      ));
    });
  }

  async function saveAll() {
    const db = getSupabase();
    if (!db) return;
    setBusy(true);
    setMessage("");
    const normalized = normalizeScenes(scenes);
    const payload = normalized.map((scene) => ({ ...scene, updated_at: new Date().toISOString() }));
    const { error } = await db.from("screenplay_scenes").upsert(payload, { onConflict: "id" });
    setBusy(false);
    if (error) {
      setMessage("تعذر حفظ التعديلات: " + error.message);
      return;
    }
    setScenes(normalized);
    setMessage("تم حفظ أسماء المشاهد وأرقامها وألوانها وترتيبها.");
  }

  async function addScene() {
    const db = getSupabase();
    if (!db || !newScene.title.trim() || !newFile) {
      setMessage("اكتبي عنوان اللقطة واختاري ملف PDF أولًا.");
      return;
    }

    setBusy(true);
    setMessage("");
    let uploadedPath: string | null = null;
    try {
      const id = (newScene.category === "transition" ? "transition-" : "scene-") +
        Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const pages = await countPdfPages(newFile);
      const uploaded = await uploadPdf(db, id, newFile);
      uploadedPath = uploaded.path;
      const categoryItems = scenes.filter((scene) => scene.category === newScene.category);
      const nextOrder = categoryItems.length
        ? Math.max(...categoryItems.map((scene) => scene.display_order)) + 1
        : 0;

      const row: SceneRow = {
        id,
        ...newScene,
        title: newScene.title.trim(),
        pages,
        pdf_url: uploaded.url,
        display_order: nextOrder,
      };
      const { error } = await db.from("screenplay_scenes").insert(row);
      if (error) throw new Error(error.message);

      setScenes((current) => normalizeScenes([...current, row]));
      setNewScene(emptyNewScene);
      setNewFile(null);
      const input = document.getElementById("new-screenplay-pdf") as HTMLInputElement | null;
      if (input) input.value = "";
      setMessage("تمت إضافة اللقطة. " + pages + " صفحات، وأُضيفت في قسمها الصحيح.");
    } catch (error) {
      if (uploadedPath) await db.storage.from("screenplay-pdfs").remove([uploadedPath]);
      setMessage(error instanceof Error ? "تعذرت إضافة اللقطة: " + error.message : "تعذرت إضافة اللقطة.");
    } finally {
      setBusy(false);
    }
  }

  async function replacePdf(scene: SceneRow, file: File | null) {
    const db = getSupabase();
    if (!db || !file) return;
    setBusy(true);
    setMessage("");
    let uploadedPath: string | null = null;
    try {
      const pages = await countPdfPages(file);
      const uploaded = await uploadPdf(db, scene.id, file);
      uploadedPath = uploaded.path;
      const { error } = await db.from("screenplay_scenes").update({
        pdf_url: uploaded.url,
        pages,
        updated_at: new Date().toISOString(),
      }).eq("id", scene.id);
      if (error) throw new Error(error.message);
      setScenes((current) => current.map((item) => item.id === scene.id
        ? { ...item, pdf_url: uploaded.url, pages }
        : item));
      setMessage("تم استبدال ملف " + scene.title + " بنجاح. الملف السابق لم يُحذف.");
    } catch (error) {
      if (uploadedPath) await db.storage.from("screenplay-pdfs").remove([uploadedPath]);
      setMessage(error instanceof Error ? "تعذر استبدال الملف: " + error.message : "تعذر استبدال الملف.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteScene(scene: SceneRow) {
    const db = getSupabase();
    if (!db || !window.confirm("هل تريدين حذف هذا المشهد من قائمة الموقع؟")) return;
    setBusy(true);
    const { error } = await db.from("screenplay_scenes").delete().eq("id", scene.id);
    if (error) {
      setBusy(false);
      setMessage("تعذر حذف المشهد: " + error.message);
      return;
    }
    const oldPath = storagePathFromUrl(scene.pdf_url);
    if (oldPath) await db.storage.from("screenplay-pdfs").remove([oldPath]);
    setScenes((current) => normalizeScenes(current.filter((item) => item.id !== scene.id)));
    setBusy(false);
    setMessage("تم حذف المشهد من الموقع.");
  }

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>, id: string) {
    event.preventDefault();
    dragIdRef.current = id;
    lastTargetRef.current = null;
    setDraggingId(id);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function dragMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const fromId = dragIdRef.current;
    if (!fromId) return;
    event.preventDefault();
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-scene-id]");
    const toId = target?.getAttribute("data-scene-id");
    if (!toId || toId === fromId || toId === lastTargetRef.current) return;
    lastTargetRef.current = toId;
    setScenes((current) => moveWithinCategory(current, fromId, toId));
  }

  function stopDrag() {
    dragIdRef.current = null;
    lastTargetRef.current = null;
    setDraggingId(null);
  }

  if (allowed === null) {
    return <main className={styles.statePage} dir="rtl">جارٍ التحقق من صلاحيات المشرفة…</main>;
  }

  if (!allowed) {
    return (
      <main className={styles.statePage} dir="rtl">
        <h1>هذه الصفحة خاصة بالمشرفة</h1>
        <a href="/dashboard">العودة إلى لوحة الحساب</a>
      </main>
    );
  }

  return (
    <main className={styles.page} dir="rtl">
      <header className={styles.header}>
        <a href="/" className={styles.backLink}>← العودة إلى الموقع</a>
        <span className={styles.eyebrow}>PLATEAU CREW HUB · SUPERVISOR CONTROL</span>
        <h1>إدارة مشاهد الفيلم</h1>
        <p>عدّلي الأسماء والأرقام والألوان، واسحبي المشاهد لإعادة ترتيبها. النهاية تسبق اللقطات الانتقالية دائمًا.</p>
      </header>

      {message && <p className={styles.message} role="status">{message}</p>}

      <section className={styles.instructions}>
        <strong>طريقة الترتيب</strong>
        <span>اسحبي علامة التحريك بجوار المشهد. يمكن تغيير الترتيب داخل كل مجموعة، بينما تظل الافتتاحية أولًا والنهاية قبل اللقطات الانتقالية.</span>
      </section>

      {categoryOrder.map((category) => {
        const group = scenes
          .filter((scene) => scene.category === category)
          .sort((a, b) => a.display_order - b.display_order);
        return (
          <section className={styles.group} key={category}>
            <h2>{categoryLabels[category]} <span>{group.length}</span></h2>
            {group.length === 0 && <p className={styles.empty}>لا توجد عناصر في هذا القسم حتى الآن.</p>}
            {group.map((scene, index) => (
              <article
                className={styles.sceneEditorCard + (draggingId === scene.id ? " " + styles.dragging : "")}
                key={scene.id}
                data-scene-id={scene.id}
              >
                <div className={styles.cardTop}>
                  <button
                    type="button"
                    className={styles.dragHandle}
                    aria-label={"تحريك " + scene.title}
                    title="اسحبي لإعادة الترتيب"
                    onPointerDown={(event) => startDrag(event, scene.id)}
                    onPointerMove={dragMove}
                    onPointerUp={stopDrag}
                    onPointerCancel={stopDrag}
                  >⠿</button>
                  <div className={styles.orderButtons}>
                    <button type="button" disabled={index === 0 || busy} onClick={() => setScenes((current) => moveBy(current, scene.id, -1))}>↑</button>
                    <button type="button" disabled={index === group.length - 1 || busy} onClick={() => setScenes((current) => moveBy(current, scene.id, 1))}>↓</button>
                  </div>
                  <strong className={styles.sceneName}>{scene.number} · {scene.title}</strong>
                  <button type="button" className={styles.deleteButton} disabled={busy} onClick={() => void deleteScene(scene)}>حذف</button>
                </div>

                <div className={styles.fields}>
                  <label>رقم المشهد
                    <input value={scene.number} onChange={(event) => updateScene(scene.id, { number: event.target.value })}/>
                  </label>
                  <label>الاسم التعريفي
                    <input value={scene.label} onChange={(event) => updateScene(scene.id, { label: event.target.value })}/>
                  </label>
                  <label className={styles.wideField}>عنوان المشهد
                    <input value={scene.title} onChange={(event) => updateScene(scene.id, { title: event.target.value })}/>
                  </label>
                  <label>الوصف المختصر
                    <input value={scene.kind} onChange={(event) => updateScene(scene.id, { kind: event.target.value })}/>
                  </label>
                  <label>نوع العنصر
                    <select value={scene.category} onChange={(event) => updateScene(scene.id, { category: event.target.value as SceneCategory })}>
                      {categoryOrder.map((item) => <option key={item} value={item}>{categoryLabels[item]}</option>)}
                    </select>
                  </label>
                  <label>لون المستطيل
                    <select value={scene.theme} onChange={(event) => updateScene(scene.id, { theme: event.target.value as SceneTheme })}>
                      {Object.entries(themeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label>عدد الصفحات
                    <input type="number" min="1" value={scene.pages} onChange={(event) => updateScene(scene.id, { pages: Math.max(1, Number(event.target.value) || 1) })}/>
                  </label>
                </div>

                <div className={styles.fileRow}>
                  <span>ملف PDF الحالي · {scene.pages} صفحات</span>
                  <label className={styles.fileButton}>
                    استبدال PDF
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      disabled={busy}
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        if (file) void replacePdf(scene, file);
                        event.currentTarget.value = "";
                      }}
                    />
                  </label>
                </div>
              </article>
            ))}
          </section>
        );
      })}

      <section className={styles.addPanel}>
        <h2>إضافة مشهد أو لقطة جديدة</h2>
        <p>اختاري نوع العنصر. اللقطة الانتقالية الجديدة ستظهر تلقائيًا بعد النهاية وفي قسم اللقطات الانتقالية.</p>
        <div className={styles.fields}>
          <label>نوع العنصر
            <select value={newScene.category} onChange={(event) => {
              const category = event.target.value as SceneCategory;
              setNewScene((current) => ({
                ...current,
                category,
                number: category === "transition" ? "12" : category === "ending" ? "09" : category === "opening" ? "01" : "09",
                kind: category === "transition" ? "لقطة انتقالية" : category === "ending" ? "المشهد التاسع" : category === "opening" ? "المشهد الأول" : "مشهد",
                label: category === "transition" ? "TRANSITION NEW" : category === "ending" ? "THE END" : category === "opening" ? "OPENING SEQUENCE" : "SCENE NEW",
              }));
            }}>
              {categoryOrder.map((item) => <option key={item} value={item}>{categoryLabels[item]}</option>)}
            </select>
          </label>
          <label>رقم المشهد
            <input value={newScene.number} onChange={(event) => setNewScene({ ...newScene, number: event.target.value })}/>
          </label>
          <label>الاسم التعريفي
            <input value={newScene.label} onChange={(event) => setNewScene({ ...newScene, label: event.target.value })}/>
          </label>
          <label className={styles.wideField}>عنوان المشهد
            <input value={newScene.title} onChange={(event) => setNewScene({ ...newScene, title: event.target.value })}/>
          </label>
          <label>الوصف المختصر
            <input value={newScene.kind} onChange={(event) => setNewScene({ ...newScene, kind: event.target.value })}/>
          </label>
          <label>لون المستطيل
            <select value={newScene.theme} onChange={(event) => setNewScene({ ...newScene, theme: event.target.value as SceneTheme })}>
              {Object.entries(themeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className={styles.wideField}>ملف PDF
            <input id="new-screenplay-pdf" type="file" accept="application/pdf,.pdf" onChange={(event) => setNewFile(event.target.files?.[0] ?? null)}/>
          </label>
        </div>
        {newFile && <p className={styles.selectedFile}>الملف المختار: {newFile.name}</p>}
        <button type="button" className={styles.addButton} disabled={busy} onClick={() => void addScene()}>
          {busy ? "جارٍ التنفيذ…" : "إضافة العنصر"}
        </button>
      </section>

      <div className={styles.saveBar}>
        <span>بعد تعديل الأسماء أو الأرقام أو الألوان أو الترتيب، اضغطي حفظ.</span>
        <button type="button" disabled={busy} onClick={() => void saveAll()}>
          {busy ? "جارٍ الحفظ…" : "حفظ كل التعديلات والترتيب"}
        </button>
      </div>
    </main>
  );
}
