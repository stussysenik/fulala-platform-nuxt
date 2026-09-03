// GET /t/{token} — server-side scan. Resolves the QR token to a table session,
// stamps it into a cookie, and 302-redirects straight to the menu. The phone
// never renders a spinner page: scan → one round trip → menu.
//
// The QR encodes the table label + seats in the URL (?t=label&s=seats) so the
// session can be personalised even before the DB lookup resolves.
import { sendRedirect, getQuery, getRouterParams, setCookie } from "h3";
import { openSessionFromScan } from "../../utils/qr.ts";
import { getDb } from "../../utils/db.ts";

export default defineEventHandler((event) => {
  const { token } = getRouterParams(event);
  const query = getQuery(event);
  const label = query.t as string | undefined;
  const seats = query.s as string | undefined;

  // Distinguish a rotated-out code (inactive) from a never-provisioned one
  // (invalid) so the menu page can tell the guest which message to show.
  const existing = getDb().prepare("SELECT id, isActive FROM qr_codes WHERE token = ?").get(token) as
    | { id: string; isActive: number }
    | undefined;

  if (!existing) {
    sendRedirect(event, "/order?scan=invalid", 302);
    return;
  }
  if (!existing.isActive) {
    sendRedirect(event, "/order?scan=inactive", 302);
    return;
  }

  // Idempotent: re-scanning an open session returns it, never duplicates.
  const { session, table } = openSessionFromScan(token);

  // Table-session carrier cookie — read by useTableSession on /order so the
  // guest's checkout POST binds to this table with zero client round-trips.
  const isSecure = event.node?.req?.protocol === "https" || event.node?.req?.headers?.["x-forwarded-proto"] === "https";
  setCookie(event, "table_session", session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    maxAge: 60 * 60 * 12, // 12h — a meal, not a login
    path: "/",
  });
  // Display label for the menu header (prefer URL-encoded value, it's instant).
  const displayLabel = label ?? table.label;
  setCookie(event, "table_label", `${displayLabel}${seats ? ` · ${seats} seats` : ""}`, {
    httpOnly: false, // readable by client JS for the header
    sameSite: "lax",
    secure: isSecure,
    maxAge: 60 * 60 * 12,
    path: "/",
  });

  sendRedirect(event, "/order", 302);
});
