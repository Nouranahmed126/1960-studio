"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getAuthUser, getPublicSupabase, getSupabase } from "../lib/supabase-browser";
import styles from "./site-content-editor.module.css";

type OverrideRow = {
  selector: string;
  text_index: number;
  content: string;
};

type SelectedText = {
  node: Text;
  selector: string;
  textIndex: number;
  original: string;
};

function selectorFor(element: Element) {
  const parts: string[] = [];
  let current: Element | null = element;

  while (current && current !== document.body) {
    const tag = current.tagName.toLowerCase();
    const siblings = current.parentElement
      ? Array.from(current.parentElement.children).filter((item) => item.tagName === current?.tagName)
      : [];
    const index = siblings.indexOf(current) + 1;
    parts.unshift(tag + ":nth-of-type(" + Math.max(index, 1) + ")");
    current = current.parentElement;
  }

  return "body > " + parts.join(" > ");
}

function textNodeAtPoint(x: number, y: number, target: EventTarget | null): Text | null {
  const documentWithCaret = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node } | null;
  };

  let candidate: Node | null = null;
  if (documentWithCaret.caretRangeFromPoint) {
    candidate = documentWithCaret.caretRangeFromPoint(x, y)?.startContainer ?? null;
  } else if (documentWithCaret.caretPositionFromPoint) {
    candidate = documentWithCaret.caretPositionFromPoint(x, y)?.offsetNode ?? null;
  }

  if (candidate?.nodeType === Node.TEXT_NODE && candidate.textContent?.trim()) {
    return candidate as Text;
  }

  const targetElement = target instanceof Element
    ? target
    : target instanceof Node
      ? target.parentElement
      : null;
  if (!targetElement) return null;

  const walker = document.createTreeWalker(targetElement, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.textContent?.trim()
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });

  return walker.nextNode() as Text | null;
}

export default function SiteContentEditor() {
  const pathname = usePathname();
  const route = pathname || "/";
  const [isSupervisor, setIsSupervisor] = useState(false);
  const [mode, setMode] = useState(false);
  const [selected, setSelected] = useState<SelectedText | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const hoveredRef = useRef<Element | null>(null);

  useEffect(() => {
    let active = true;
    async function checkSupervisor() {
      const db = getSupabase();
      if (!db) return;
      const { data: { user } } = await getAuthUser();
      if (!user) return;
      const { data, error } = await db
        .from("profiles")
        .select("app_role,approval_status")
        .eq("id", user.id)
        .maybeSingle();
      if (!active || error) return;
      setIsSupervisor(data?.app_role === "supervisor" && data?.approval_status === "approved");
    }
    void checkSupervisor();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const db = getPublicSupabase();
    if (!db) return;

    let rows: OverrideRow[] = [];
    const applyOverrides = () => {
      if (!active || document.body.dataset.siteEditMode === "true") return;
      for (const row of rows) {
        try {
          const element = document.querySelector(row.selector);
          const node = element?.childNodes[row.text_index];
          if (node?.nodeType === Node.TEXT_NODE && node.nodeValue !== row.content) {
            node.nodeValue = row.content;
          }
        } catch {
          // A selector can become stale after a future layout change.
        }
      }
    };

    void db
      .from("site_text_overrides")
      .select("selector,text_index,content")
      .eq("route", route)
      .then(({ data, error }) => {
        if (!active || error) return;
        rows = (data ?? []) as OverrideRow[];
        applyOverrides();
      });

    const observer = new MutationObserver(() => applyOverrides());
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [route, mode]);

  useEffect(() => {
    if (!isSupervisor) return;
    document.body.dataset.siteEditMode = mode ? "true" : "false";
    return () => {
      delete document.body.dataset.siteEditMode;
      hoveredRef.current?.classList.remove("site-content-edit-hover");
      hoveredRef.current = null;
    };
  }, [isSupervisor, mode]);

  useEffect(() => {
    if (!isSupervisor || !mode) {
      hoveredRef.current?.classList.remove("site-content-edit-hover");
      hoveredRef.current = null;
      return;
    }

    const excluded = "input,textarea,select,option,svg,script,style,[aria-hidden='true'],[data-site-editor-ui],[contenteditable='true'],[data-no-site-edit],.pdfCanvasFrame,.viewerBackdrop";

    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      const element = target instanceof Element
        ? target
        : target instanceof Node
          ? target.parentElement
          : null;
      if (!element || element.closest(excluded)) return;

      const node = textNodeAtPoint(event.clientX, event.clientY, target);
      if (!node?.parentElement) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      const parent = node.parentElement;
      const textIndex = Array.from(parent.childNodes).indexOf(node);
      setSelected({
        node,
        selector: selectorFor(parent),
        textIndex,
        original: node.nodeValue ?? "",
      });
      setDraft(node.nodeValue ?? "");
      setMessage("");
    };

    const handlePointerOver = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const element = target.closest(excluded) ? null : target;
      if (hoveredRef.current === element) return;
      hoveredRef.current?.classList.remove("site-content-edit-hover");
      hoveredRef.current = element;
      hoveredRef.current?.classList.add("site-content-edit-hover");
    };

    const handlePointerOut = () => {
      hoveredRef.current?.classList.remove("site-content-edit-hover");
      hoveredRef.current = null;
    };

    document.addEventListener("click", handleClick, true);
    document.addEventListener("pointerover", handlePointerOver, true);
    document.addEventListener("pointerout", handlePointerOut, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("pointerover", handlePointerOver, true);
      document.removeEventListener("pointerout", handlePointerOut, true);
      hoveredRef.current?.classList.remove("site-content-edit-hover");
      hoveredRef.current = null;
    };
  }, [isSupervisor, mode]);

  async function saveText() {
    if (!selected) return;
    const db = getSupabase();
    if (!db) {
      setMessage("تعذر الاتصال بقاعدة البيانات.");
      return;
    }

    setSaving(true);
    const { data: { user } } = await getAuthUser();
    if (!user) {
      setSaving(false);
      setMessage("انتهت جلسة الدخول. سجّلي الدخول مرة أخرى.");
      return;
    }

    const result = await db.from("site_text_overrides").upsert({
      route,
      selector: selected.selector,
      text_index: selected.textIndex,
      content: draft,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: "route,selector,text_index" });

    setSaving(false);
    if (result.error) {
      setMessage("تعذر حفظ النص: " + result.error.message);
      return;
    }

    selected.node.nodeValue = draft;
    setSelected(null);
    setMessage("تم حفظ التعديل على هذه الصفحة.");
  }

  async function resetText() {
    if (!selected) return;
    const db = getSupabase();
    if (!db) return;
    setSaving(true);
    const result = await db
      .from("site_text_overrides")
      .delete()
      .eq("route", route)
      .eq("selector", selected.selector)
      .eq("text_index", selected.textIndex);
    setSaving(false);
    if (result.error) {
      setMessage("تعذر استعادة النص الأصلي: " + result.error.message);
      return;
    }
    window.location.reload();
  }

  if (!isSupervisor) return null;

  return (
    <>
      <div className={styles.toolbar} data-site-editor-ui>
        <button
          type="button"
          className={mode ? styles.activeButton : styles.mainButton}
          onClick={() => {
            setSelected(null);
            setMode((value) => !value);
            setMessage("");
          }}
        >
          {mode ? "إنهاء تعديل النصوص" : "✎ تعديل نصوص الموقع"}
        </button>
        <Link className={styles.manageLink} href="/screenplay-admin">
          إدارة المشاهد
        </Link>
        {mode && <span className={styles.hint}>اضغطي على أي نص لتعديله</span>}
      </div>

      {selected && (
        <div className={styles.modalBackdrop} data-site-editor-ui>
          <section className={styles.editorModal} role="dialog" aria-modal="true" aria-labelledby="site-edit-title" dir="rtl">
            <h2 id="site-edit-title">تعديل نص الصفحة</h2>
            <p>التعديل خاص بهذه الصفحة، ويظهر للزوار بعد الحفظ.</p>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={5}
              autoFocus
            />
            {message && <p className={styles.message} role="alert">{message}</p>}
            <div className={styles.actions}>
              <button type="button" disabled={saving} onClick={() => void saveText()}>
                {saving ? "جارٍ الحفظ…" : "حفظ التعديل"}
              </button>
              <button type="button" className={styles.resetButton} disabled={saving} onClick={() => void resetText()}>
                استعادة النص الأصلي
              </button>
              <button type="button" className={styles.cancelButton} disabled={saving} onClick={() => setSelected(null)}>
                إلغاء
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
