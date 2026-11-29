"use client";

import MiniCinemaIcon from "./mini-cinema-icon";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getAuthUser, getSupabase } from "../lib/supabase-browser";
import { usePathname } from "next/navigation";

const groups = [
  { title: "الإدارة والقيادة", links: [["/", "الرئيسية", "⌂"], ["/dashboard", "حسابي", "👤"], ["/honor-board", "الشرف", "🏆"], ["/crew", "النجوم", "⭐"], ["/meetings", "الاجتماعات", "📅"]] },
  { title: "أقسام الفيلم", links: [["/teams/5", "الكتابة والسيناريو", "✍️"], ["/teams/3", "التصوير والإخراج", "🎥"], ["/teams/4", "المونتاج", "🎞️"], ["/teams/1", "التصميم والصوت", "🎨"], ["/teams/2", "الإنتاج والممثلين", "🎬"]] },
  { title: "الأرشيف والتواصل", links: [["/museum", "متحف الفريق", "📻"], ["/gallery", "الكواليس", "📸"], ["/production-hub", "الإنتاج", "🎬"], ["/submissions", "التسليمات", "📥"]] },
] as const;

const quick = [["/", "الرئيسية", "⌂"], ["/museum", "متحف الفريق", "📻"], ["/sectors", "الفرق", "🎬"], ["/gallery", "الكواليس", "📸"], ["/dashboard", "حسابي", "👤"]] as const;

export default function SiteNavigation() {
  const [open, setOpen] = useState(false);
  const [navExpanded, setNavExpanded] = useState(false);
  const [pendingTab, setPendingTab] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [isSupervisor, setIsSupervisor] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const path = usePathname();
  const activeTab = pendingTab ?? path;

  useEffect(() => {
    setPendingTab(null);
    setOpen(false);
    setNavExpanded(false);
  }, [path]);

  useEffect(() => {
    const db = getSupabase();
    if (!db) {
      setSignedIn(false);
      setIsSupervisor(false);
      return;
    }

    let active = true;
    async function syncRole(userId: string | null) {
      if (!userId) {
        if (active) {
          setSignedIn(false);
          setIsSupervisor(false);
          setEditMode(false);
          window.dispatchEvent(new CustomEvent("site:toggle-edit-mode", { detail: false }));
        }
        return;
      }

      if (active) setSignedIn(true);
      const { data, error } = await db!
        .from("profiles")
        .select("app_role,approval_status")
        .eq("id", userId)
        .maybeSingle();

      if (!active) return;
      const allowed = !error && data?.app_role === "supervisor" && data?.approval_status === "approved";
      setIsSupervisor(allowed);
      if (!allowed) {
        setEditMode(false);
        window.dispatchEvent(new CustomEvent("site:toggle-edit-mode", { detail: false }));
      }
    }

    void getAuthUser().then(({ data: { user } }) => {
      void syncRole(user?.id ?? null);
    });
    const auth = db!.auth.onAuthStateChange((_event, session) => {
      const userId = session?.user?.id ?? null;
      Promise.resolve().then(() => syncRole(userId));
    });

    return () => {
      active = false;
      auth.data.subscription.unsubscribe();
    };
  }, []);

  function toggleTextEditing() {
    const next = !editMode;
    setEditMode(next);
    window.dispatchEvent(new CustomEvent("site:toggle-edit-mode", { detail: next }));
    setNavExpanded(false);
  }

  return (
    <>
      <button
        className={"site-menu-trigger" + (path === "/decor-studio" ? " studio-character-menu" : "")}
        data-site-editor-ui
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen(!open)}
        aria-label="فتح قائمة الأقسام"
        title="الأقسام"
      >‹</button>

      {open && (
        <>
          <div className="site-menu-shade" data-site-editor-ui onClick={() => setOpen(false)} />
          <nav id="site-menu" className="site-menu-panel site-menu-compact" data-site-editor-ui aria-label="كل أقسام الموقع">
            <div className="site-menu-header">
              <strong>Plateau Crew Hub</strong>
              <button onClick={() => setOpen(false)} aria-label="إغلاق القائمة">✕</button>
            </div>
            {groups.map((group) => (
              <section className="site-menu-group" key={group.title}>
                <h2>{group.title}</h2>
                <div className="site-menu-grid">
                  {group.links.map(([href, name]) => (
                    <Link
                      key={href}
                      href={href}
                      prefetch
                      onClick={() => { setPendingTab(href); setOpen(false); }}
                      aria-current={activeTab === href ? "page" : undefined}
                    >
                      <span aria-hidden="true">
                        <MiniCinemaIcon
                          kind={href.includes("teams/3") || href === "/production-hub" ? "camera" : href.includes("teams/4") || href === "/gallery" ? "film" : href === "/museum" ? "radio" : href.includes("teams/") ? "clap" : "tv"}
                          size={17}
                        />
                      </span>
                      <small>{name}</small>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
            {isSupervisor && (
              <Link
                className="site-menu-admin"
                href="/screenplay-admin"
                onClick={() => { setPendingTab("/screenplay-admin"); setOpen(false); }}
              >
                <span aria-hidden="true">✎</span>
                إدارة المشاهد
              </Link>
            )}
            {signedIn === false && <Link className="site-menu-login" href="/login">🔑 تسجيل الدخول</Link>}
          </nav>
        </>
      )}

      <button
        type="button"
        className={"site-bottom-toggle" + (navExpanded ? " is-expanded" : "")}
        data-site-editor-ui
        aria-label={navExpanded ? "إخفاء شريط التنقل" : "إظهار شريط التنقل"}
        aria-expanded={navExpanded}
        onClick={() => setNavExpanded((value) => !value)}
      >{navExpanded ? "⌄" : "⌃"}</button>

      <nav
        className={"site-bottom-nav site-bottom-collapsible" + (navExpanded ? " is-expanded" : "")}
        data-site-editor-ui
        aria-label="التنقل السريع"
        aria-hidden={!navExpanded}
      >
        <div className="site-bottom-scroll">
          {quick.map(([href, name]) => (
            <Link
              key={href}
              href={href}
              prefetch
              tabIndex={navExpanded ? 0 : -1}
              onClick={() => { setPendingTab(href); setNavExpanded(false); }}
              aria-current={activeTab === href ? "page" : undefined}
            >
              <span>
                <MiniCinemaIcon kind={href === "/sectors" ? "camera" : href === "/gallery" ? "film" : href === "/museum" ? "radio" : "tv"} size={19} />
              </span>
              <small>{name}</small>
            </Link>
          ))}

          {isSupervisor && (
            <button
              type="button"
              className={"site-bottom-edit" + (editMode ? " is-active" : "")}
              tabIndex={navExpanded ? 0 : -1}
              aria-label={editMode ? "إيقاف وضع تحرير النصوص" : "تفعيل وضع تحرير النصوص"}
              aria-pressed={editMode}
              title="تحرير نصوص الموقع"
              onClick={toggleTextEditing}
            >
              <span aria-hidden="true">
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m16 4 4 4M4 20l4.2-.9L19 8.3a2.1 2.1 0 0 0-3-3L5.2 16.1 4 20Z" />
                  <path d="m14.5 5.5 4 4" />
                </svg>
              </span>
              <small>تحرير</small>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
