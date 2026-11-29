"use client";

import Link from "next/link";
import {useState, type FormEvent} from "react";
import {getSupabase} from "../../lib/supabase-browser";
import "./supervisor-access.css";

type Action = "unlock" | "enroll" | "revoke";

function numericPin(value: string) {
  return Array.from(value, character => {
    const code = character.charCodeAt(0);
    if (code >= 0x660 && code <= 0x669) return String(code - 0x660);
    if (code >= 0x6f0 && code <= 0x6f9) return String(code - 0x6f0);
    return character;
  }).join("").replace(/[^0-9]/g, "").slice(0, 4);
}

export default function SupervisorAccess() {
  const [account, setAccount] = useState("");
  const [pin, setPin] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function send(action: Action) {
    if (busy) return;
    setError("");
    setNotice("");

    if (!account) {
      setError("اختاري حساب المشرف.");
      return;
    }
    if (action !== "revoke" && !/^\d{4}$/.test(pin)) {
      setError("أدخلي أربعة أرقام.");
      return;
    }

    setBusy(true);
    try {
      const db = getSupabase();
      const headers: Record<string, string> = {"Content-Type": "application/json"};
      if (action === "enroll") {
        const session = await db?.auth.getSession();
        const token = session?.data.session?.access_token;
        if (!token) {
          setError("سجّلي الدخول بحساب المشرف أولًا ثم عودي لتفعيل هذا الجهاز.");
          return;
        }
        headers.Authorization = `Bearer ${token}`;
      }

      const result = await fetch("/api/supervisor-access", {
        method: "POST",
        headers,
        body: JSON.stringify({account, action, ...(action !== "revoke" ? {pin} : {})}),
      });
      const data = await result.json();
      if (!result.ok) {
        setError(data.error || "تعذّر إكمال الدخول. حاولي مرة أخرى.");
        setPin("");
        return;
      }

      if (action === "unlock") {
        if (!db || typeof data.access_token !== "string" || typeof data.refresh_token !== "string") {
          setError("تعذّر حفظ جلسة الإشراف. حاولي مرة أخرى.");
          return;
        }
        const {error: sessionError} = await db.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
        });
        if (sessionError) {
          setError("تعذّر حفظ جلسة الإشراف. حاولي مرة أخرى.");
          return;
        }
        window.location.replace("/dashboard");
        return;
      }

      setPin("");
      setEnrolling(false);
      setNotice(action === "enroll"
        ? "تم تفعيل الدخول السريع على هذا الجهاز لمدة سبعة أيام."
        : "تم إلغاء الثقة بهذا الجهاز.");
    } catch {
      setError("تعذّر الاتصال. حاولي مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(enrolling ? "enroll" : "unlock");
  }

  return <main dir="rtl" className="supervisor-access">
    <section className="supervisor-access-card" aria-labelledby="supervisor-access-title">
      <Link href="/" className="supervisor-access-brand" dir="ltr">Plateau Crew Hub</Link>
      <h1 id="supervisor-access-title">دخول سريع للمشرفين</h1>
      <form onSubmit={submit} className="supervisor-access-form">
        <label htmlFor="supervisor-account">حساب المشرف</label>
        <select id="supervisor-account" value={account} disabled={busy} required onChange={event => {
          setAccount(event.target.value);
          setPin("");
          setError("");
          setNotice("");
        }}>
          <option value="">اختاري الحساب</option>
          <option value="nouran">المشرفة نوران أحمد</option>
          <option value="ahmed">دكتور أحمد عبد المنعم</option>
        </select>

        <label htmlFor="supervisor-pin">{enrolling ? "اختاري PIN لهذا الجهاز" : "رمز PIN"}</label>
        <input type="password" id="supervisor-pin" dir="ltr" inputMode="numeric" pattern="[0-9]{4}"
          minLength={4} maxLength={4} autoComplete="off" required value={pin} disabled={busy}
          onChange={event => setPin(numericPin(event.target.value))}/>

        <button type="submit" disabled={busy}>{busy ? "جارٍ التحقق…" : enrolling ? "تفعيل هذا الجهاز" : "فتح لوحة الإشراف"}</button>
        {error && <p className="supervisor-access-error" role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
      </form>

      <div className="supervisor-access-options">
        <button type="button" disabled={busy} onClick={() => {
          setEnrolling(!enrolling);
          setPin("");
          setError("");
          setNotice("");
        }}>
          {enrolling ? "العودة للدخول بالـPIN" : "تفعيل جهاز لأول مرة"}
        </button>
        {enrolling && <p>
          يلزم تسجيل الدخول حديثًا بحساب المشرف لتفعيل الجهاز. <Link href="/login?next=%2Fsupervisor-access&fresh=1">الدخول بكلمة المرور</Link>
        </p>}
        {!enrolling && <button type="button" disabled={busy || !account} onClick={() => void send("revoke")}>
          إلغاء الثقة بهذا الجهاز
        </button>}
        <Link href="/login">الدخول المعتاد</Link>
      </div>
    </section>
  </main>;
}
