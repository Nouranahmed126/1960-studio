import {createHash, createHmac, randomBytes} from "node:crypto";
import {createClient, type SupabaseClient} from "@supabase/supabase-js";
import {NextRequest, NextResponse} from "next/server";

export const runtime = "nodejs";

const trustAgeSeconds = 7 * 24 * 60 * 60;
const deniedMessage = "الرمز غير صحيح أو انتهى تفعيل الجهاز. يمكنك تفعيل الجهاز مرة أخرى.";
const serverAuth = {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false};
const cookieOptions = {httpOnly: true, secure: true, sameSite: "strict", path: "/"} as const;

function response(status: number, body: object) {
  return NextResponse.json(body, {status, headers: {"Cache-Control": "no-store"}});
}

function isSameOrigin(request: NextRequest) {
  try {
    const origin = new URL(request.headers.get("origin") ?? "");
    const loopback = origin.hostname === "localhost" || origin.hostname === "127.0.0.1";
    return origin.host === request.headers.get("host") &&
      (origin.protocol === "https:" || (loopback && origin.protocol === "http:"));
  } catch {
    return false;
  }
}

function deviceDigest(deviceToken: string) {
  return createHash("sha256").update(deviceToken).digest("hex");
}

function pinDigest(secret: string, userId: string, deviceToken: string, pin: string) {
  return createHmac("sha256", secret).update(`${userId}:${deviceToken}:${pin}`).digest("hex");
}

function hasRecentPasswordLogin(verifiedToken: string) {
  try {
    const claims = JSON.parse(Buffer.from(verifiedToken.split(".")[1], "base64url").toString("utf8"));
    const now = Math.floor(Date.now() / 1000);
    return Array.isArray(claims.amr) && claims.amr.some((entry: {method?: string; timestamp?: number}) =>
      entry.method === "password" && typeof entry.timestamp === "number" &&
      entry.timestamp <= now && entry.timestamp >= now - 10 * 60
    );
  } catch {
    return false;
  }
}

async function eligibleSupervisor(admin: SupabaseClient, userId: string) {
  const [account, profile, factors] = await Promise.all([
    admin.auth.admin.getUserById(userId),
    admin.from("profiles").select("app_role,approval_status").eq("id", userId).maybeSingle(),
    admin.auth.admin.mfa.listFactors({userId}),
  ]);
  if (account.error || profile.error || factors.error) return null;

  const user = account.data.user;
  if (user?.id !== userId || !user.email || !user.email_confirmed_at ||
      (user.banned_until && new Date(user.banned_until).getTime() > Date.now()) ||
      user.app_metadata?.must_change_password === true ||
      profile.data?.app_role !== "supervisor" || profile.data.approval_status !== "approved" ||
      factors.data.factors.some(factor => factor.status === "verified")) return null;
  return user;
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return response(403, {error: "تعذّر التحقق من مصدر الطلب."});
  }

  const body = await request.json().catch(() => null);
  const account = body?.account;
  const action = body?.action;
  if ((account !== "nouran" && account !== "ahmed") ||
      (action !== "enroll" && action !== "unlock" && action !== "revoke")) {
    return response(400, {error: "اختاري حساب المشرف."});
  }
  const pin = body?.pin;
  if (action !== "revoke" && (typeof pin !== "string" || !/^\d{4}$/.test(pin))) {
    return response(400, {error: "أدخلي رمزًا مكوّنًا من أربعة أرقام."});
  }

  const nouranId = process.env.QUICK_SUPERVISOR_NOURAN_ID;
  const ahmedId = process.env.QUICK_SUPERVISOR_AHMED_ID;
  const userId = account === "nouran" ? nouranId : ahmedId;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const secret = process.env.QUICK_SUPERVISOR_PIN_KEY;
  if (!url || !anonKey || !serviceKey || !secret || !/^[0-9a-f]{64}$/i.test(secret) ||
      !userId || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(userId) ||
      (nouranId && ahmedId && nouranId.toLowerCase() === ahmedId.toLowerCase())) {
    return response(503, {error: "الدخول السريع غير مفعّل لهذا الحساب."});
  }

  try {
    const admin = createClient(url, serviceKey, {auth: serverAuth});
    const authClient = createClient(url, anonKey, {auth: serverAuth});
    const cookieName = `__Host-plateau-supervisor-${account}`;
    const savedToken = request.cookies.get(cookieName)?.value;
    const trustedToken = savedToken && /^[0-9a-f]{64}$/.test(savedToken) ? savedToken : undefined;

    if (action === "revoke") {
      if (trustedToken) {
        const {error} = await admin.from("quick_supervisor_devices")
          .update({revoked_at: new Date().toISOString()})
          .eq("user_id", userId).eq("device_digest", deviceDigest(trustedToken));
        if (error) return response(503, {error: "تعذّر إلغاء الثقة بالجهاز. حاولي مرة أخرى."});
      }
      const result = response(200, {revoked: true});
      result.cookies.set(cookieName, "", {...cookieOptions, maxAge: 0});
      return result;
    }

    if (action === "enroll") {
      const authorization = request.headers.get("authorization") ?? "";
      const token = /^Bearer (\S+)$/i.exec(authorization)?.[1];
      if (!token) return response(401, {error: "سجّلي الدخول أولًا بحساب المشرف لتفعيل هذا الجهاز."});

      const {data, error} = await authClient.auth.getUser(token);
      if (error || data.user?.id !== userId || !await eligibleSupervisor(admin, userId)) {
        return response(403, {error: "هذا الحساب غير مؤهّل لتفعيل الدخول السريع."});
      }
      if (!hasRecentPasswordLogin(token)) {
        return response(401, {error: "سجّلي الدخول بكلمة المرور مرة أخرى لتفعيل هذا الجهاز."});
      }

      if (trustedToken) {
        const {error: revokeError} = await admin.from("quick_supervisor_devices")
          .update({revoked_at: new Date().toISOString()})
          .eq("user_id", userId).eq("device_digest", deviceDigest(trustedToken));
        if (revokeError) return response(503, {error: "تعذّر تفعيل الجهاز. حاولي مرة أخرى."});
      }

      const device = randomBytes(32).toString("hex");
      const {error: insertError} = await admin.from("quick_supervisor_devices").insert({
        user_id: userId,
        device_digest: deviceDigest(device),
        pin_digest: pinDigest(secret, userId, device, pin),
        expires_at: new Date(Date.now() + 1000 * trustAgeSeconds).toISOString(),
      });
      if (insertError) return response(503, {error: "تعذّر تفعيل الجهاز. حاولي مرة أخرى."});

      const result = response(200, {enrolled: true});
      result.cookies.set(cookieName, device, {...cookieOptions, maxAge: trustAgeSeconds});
      return result;
    }

    if (!trustedToken) return response(401, {error: "فعّلي هذا الجهاز أولًا باستخدام حساب المشرف."});
    const {data: validPin, error: verifyError} = await admin.rpc("verify_quick_supervisor_pin", {
      p_user_id: userId,
      p_device_digest: deviceDigest(trustedToken),
      p_pin_digest: pinDigest(secret, userId, trustedToken, pin),
    });
    if (verifyError) return response(503, {error: "تعذّر التحقق من الرمز. حاولي مرة أخرى."});
    if (validPin !== true) return response(401, {error: deniedMessage});

    const user = await eligibleSupervisor(admin, userId);
    if (!user?.email) return response(403, {error: "هذا الحساب غير مؤهّل للدخول السريع."});
    const {data: link, error: linkError} = await admin.auth.admin.generateLink({type: "magiclink", email: user.email});
    if (linkError || link.user.id !== userId) return response(503, {error: "تعذّر فتح جلسة الإشراف."});

    const {data: login, error: loginError} = await authClient.auth.verifyOtp({
      type: "magiclink", token_hash: link.properties.hashed_token,
    });
    if (loginError || !login.session || login.user?.id !== userId) {
      return response(503, {error: "تعذّر فتح جلسة الإشراف."});
    }
    return response(200, {
      access_token: login.session.access_token,
      refresh_token: login.session.refresh_token,
    });
  } catch {
    return response(503, {error: "الدخول السريع غير متاح مؤقتًا."});
  }
}
