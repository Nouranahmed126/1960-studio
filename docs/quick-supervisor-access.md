# Quick Supervisor Access

The separate `/supervisor-access` page uses an existing approved supervisor account. A one-time enrollment follows a password sign-in. On that trusted browser, selecting the enrolled account and entering its four-digit PIN opens the existing `/dashboard`. Student sign-in and existing role checks stay on their current paths.

## Enable it

1. Apply `supabase/migrations/20261129023603_quick_supervisor_access.sql` to the intended Supabase environment. The migration adds the device table and its verification function. Client roles have no access to either object.
2. Set the following server-only environment variables, using the UUIDs of the **existing approved supervisor accounts**. Keep the Supabase URL and anon key pointed at the same project.

   | Variable | Value |
   | --- | --- |
   | `SUPABASE_SERVICE_ROLE_KEY` | Server-side service role key for the same Supabase project |
   | `QUICK_SUPERVISOR_NOURAN_ID` | Auth UUID for Nouran Ahmed |
   | `QUICK_SUPERVISOR_AHMED_ID` | Auth UUID for Ahmed Abdelmoneim |
   | `QUICK_SUPERVISOR_PIN_KEY` | Random 32-byte key encoded in hexadecimal, for example `openssl rand -hex 32` |

3. Deploy over HTTPS. Open **دخول سريع للمشرفين** from login, choose **تفعيل جهاز لأول مرة**, sign in with the supervisor password, then choose a PIN within ten minutes. Repeat separately for each supervisor or device.
4. Confirm a wrong PIN produces an error and the correct PIN opens the selected supervisor's dashboard.

A trusted device expires after seven days. Five consecutive incorrect PINs disable it until the supervisor enrolls again with the password. **إلغاء الثقة بهذا الجهاز** disables the device immediately. PIN verification requires the browser cookie even if the PIN is correct. Accounts with active MFA, a ban, or a required password change continue through their existing authentication flow.

The route stays disabled for any account with missing configuration. Enable and validate it on a test project before enabling it on the official site.
