import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { SessionGuard } from "@noxfabric/ui";
import { sessionPhase } from "@noxfabric/ui/models";

const now = Date.UTC(2026, 11, 28, 14);
const active = (expiresAt) => ({ status: "active", expiresAt });
const html = (session, props) =>
  render(h(SessionGuard, { session, onSignIn() {}, ...props }));

test("an active session warns, then expires at its exact time", () => {
  const phase = (left, warnBefore) =>
    sessionPhase(active(now + left), now, warnBefore).phase;
  assert.equal(phase(300001), "active");
  assert.equal(phase(300000), "expiring");
  assert.equal(phase(1), "expiring");
  assert.equal(phase(0), "expired");
  assert.equal(phase(-5000), "expired");
  assert.equal(phase(60000, 30000), "active");
  assert.deepEqual(sessionPhase(active("2026-12-28T15:01:00+01:00"), now), {
    phase: "expiring",
    millisecondsLeft: 60000,
  });
});

test("an unknown end never expires a session", () => {
  for (const end of [undefined, null, "", "soon", NaN, "2026-12-28T14:00:00"])
    assert.deepEqual(sessionPhase(active(end), now), {
      phase: "active",
      millisecondsLeft: null,
    });
});

test("the state of the host wins over the clock", () => {
  for (const status of ["expired", "signed-out", "reauthentication"])
    assert.equal(sessionPhase({ status }, now).phase, status);
});

test("the server markup does not depend on the clock", () => {
  const later = html(active(Date.now() + 3600000));
  assert.equal(html(active(Date.now() - 1000)), later);
  assert.equal(html(active(Date.now() + 1000)), later);
  assert.doesNotMatch(later, /<dialog|<time/);
});

test("prompts name the reason, the account and the unsaved changes", () => {
  const expired = html({ status: "expired" }, { account: "a@b.example" });
  assert.match(expired, /<dialog/);
  assert.match(expired, /Account: a@b.example/);
  assert.doesNotMatch(expired, /unsaved/);
  assert.match(html({ status: "expired" }, { dirty: true }), /unsaved/);
  assert.match(
    html({ status: "reauthentication", reason: "Deleting needs it." }),
    /Deleting needs it\./,
  );
});

test("a sign-in page opens in a new tab, and unsafe URLs are left out", () => {
  const link = (signInHref) =>
    html({ status: "signed-out" }, { onSignIn: undefined, signInHref });
  assert.match(link("/login"), /<a href="\/login" target="_blank"/);
  assert.doesNotMatch(link("javascript:alert(1)"), /<a |javascript/);
});
