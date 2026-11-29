import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../app/site-content-editor.tsx", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../app/site-navigation.tsx", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261129021828_supervisor_site_editor_and_screenplay_manager.sql", import.meta.url), "utf8");

test("site-wide text editing is mounted globally and restricted to approved supervisors", () => {
  assert.match(layout, /SiteContentEditor/);
  assert.match(editor, /app_role/);
  assert.match(editor, /approval_status/);
  assert.match(editor, /dataset\.siteEditMode/);
  assert.match(editor, /site:toggle-edit-mode/);
  assert.match(navigation, /site:toggle-edit-mode/);
  assert.match(navigation, /site-bottom-edit/);
  assert.match(navigation, /data-site-editor-ui/);
  assert.match(navigation, /تحرير/);
  assert.match(navigation, /screenplay-admin/);
  assert.doesNotMatch(editor, /styles\.toolbar|إدارة المشاهد|اضغطي على أي نص لتعديله/);
});

test("text overrides are stored by route and stable DOM selector and can be reset", () => {
  assert.match(editor, /site_text_overrides/);
  assert.match(editor, /onConflict: "route,selector,text_index"/);
  assert.match(editor, /استعادة النص الأصلي/);
  assert.match(editor, /MutationObserver/);
  assert.match(migration, /primary key \(route, selector, text_index\)/);
  assert.match(migration, /Supervisors edit site text overrides/);
});
