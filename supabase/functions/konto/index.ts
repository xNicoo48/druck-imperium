// Konto anlegen und löschen. Anmelden läuft direkt über Supabase Auth.
// Ohne JWT-Pflicht, weil beim Anlegen noch niemand angemeldet ist. Das Löschen prüft das Token selbst.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const KOPF = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
const sagt = (status: number, inhalt: unknown) => new Response(JSON.stringify(inhalt), { status, headers: KOPF });
const hash = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: KOPF });
  if (req.method !== "POST") return sagt(405, { fehler: "methode" });
  try {
    const roh = await req.text(); if (roh.length > 2000) return sagt(413, { fehler: "eingabe" });
    const { was, name, passwort } = JSON.parse(roh);

    if (was === "loeschen") {
      const { data } = await db.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""));
      if (!data.user) return sagt(401, { fehler: "anmeldung" });
      const { error } = await db.auth.admin.deleteUser(data.user.id);   // Spieler und Stand hängen daran und gehen mit
      return error ? sagt(500, { fehler: "server" }) : sagt(200, { ok: true });
    }
    if (was !== "anlegen") return sagt(400, { fehler: "eingabe" });

    const n = String(name ?? "").replace(/[\p{C}<>"&:]/gu, "").replace(/\s+/g, " ").trim();
    if (n.length < 3 || n.length > 20 || n !== name) return sagt(400, { fehler: "name" });
    if (typeof passwort !== "string" || passwort.length < 8 || new TextEncoder().encode(passwort).length > 72) return sagt(400, { fehler: "passwort" });

    // Höchstens 5 neue Konten je Anschluss und Stunde, 200 insgesamt am Tag. Gespeichert wird nur ein Hash, für einen Tag.
    const woher = await hash((req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() + Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
    const vor = (h: number) => new Date(Date.now() - h * 36e5).toISOString();
    await db.from("anmeldebremse").delete().lt("zeit", vor(24));
    const a = await db.from("anmeldebremse").select("id", { count: "exact", head: true }).eq("herkunft", woher).gt("zeit", vor(1));
    const b = await db.from("anmeldebremse").select("id", { count: "exact", head: true });
    if (a.error || b.error) return sagt(500, { fehler: "server" });
    if ((a.count ?? 0) >= 5 || (b.count ?? 0) >= 200) return sagt(429, { fehler: "bremse" });

    const schluessel = n.normalize("NFKC").toLowerCase();
    const da = await db.from("spieler").select("id").eq("schluessel", schluessel).maybeSingle();
    if (da.data) return sagt(409, { fehler: "vergeben" });
    await db.from("anmeldebremse").insert({ herkunft: woher });

    const email = (await hash(schluessel)).slice(0, 40) + "@spieler.druck-imperium.invalid";   // keine echte Adresse, nur für das Anmeldesystem
    const neu = await db.auth.admin.createUser({ email, password: passwort, email_confirm: true });
    if (neu.error) return neu.error.code === "email_exists" ? sagt(409, { fehler: "vergeben" }) : neu.error.code === "weak_password" ? sagt(400, { fehler: "passwort" }) : sagt(500, { fehler: "server" });
    const eintrag = await db.from("spieler").insert({ id: neu.data.user.id, name: n, schluessel });
    if (eintrag.error) { await db.auth.admin.deleteUser(neu.data.user.id); return sagt(409, { fehler: "vergeben" }); }
    return sagt(200, { ok: true });
  } catch {
    return sagt(400, { fehler: "eingabe" });
  }
});
