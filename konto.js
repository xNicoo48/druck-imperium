// Freiwilliges Konto: Spielstand online sichern und auf anderen Geräten weiterspielen.
// Der Schlüssel unten ist öffentlich gedacht. Wer was lesen darf, regelt die Datenbank (supabase/migrations).
window.Konto = (() => {
  const URL = 'https://wezvohjdlfnbbyolbfhv.supabase.co', KEY = 'sb_publishable_f0CnFC9nn1arQJzuE3BtwQ_6gEfsa8T', ORT = 'druck-imperium-1:konto', GERAET = 'druck-imperium-1:geraet';
  const geht = /github\.io$|^localhost$/.test(location.hostname) && !!(window.crypto && crypto.subtle);
  const FEHLER = { name: 'Der Name braucht 3 bis 20 Zeichen.', passwort: 'Das Passwort braucht mindestens 8 Zeichen.', vergeben: 'Diesen Namen gibt es schon. Nimm einen anderen oder melde dich an.', bremse: 'Gerade wurden zu viele Konten angelegt. Versuch es in einer Stunde noch einmal.', falsch: 'Name oder Passwort stimmt nicht.', netz: 'Keine Verbindung zum Online-Speicher. Dein Spiel läuft trotzdem weiter.' };
  const lies = () => { try { return JSON.parse(localStorage.getItem(ORT)); } catch { return null; } };
  const merke = k => { try { k ? localStorage.setItem(ORT, JSON.stringify(k)) : localStorage.removeItem(ORT); } catch {} ich = k; };
  let ich = geht ? lies() : null, erneuert = null;
  let geraet = ''; try { geraet = localStorage.getItem(GERAET) || ''; if (!geraet) localStorage.setItem(GERAET, geraet = Math.random().toString(36).slice(2, 12)); } catch {}

  async function ruf(pfad, daten, token, mehr = {}) {
    let r; try { r = await fetch(URL + pfad, { method: daten === undefined ? 'GET' : 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: daten === undefined ? undefined : JSON.stringify(daten), ...mehr }); } catch { return { status: 0 }; }
    let w = null; try { w = await r.json(); } catch {} return { status: r.status, w };
  }
  const putz = n => n.replace(/[\p{C}<>"&:]/gu, '').replace(/\s+/g, ' ').trim();
  const adresse = async n => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(n.normalize('NFKC').toLowerCase())))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 40) + '@spieler.druck-imperium.invalid';
  const marke = w => ({ token: w.access_token, neu: w.refresh_token, ab: Date.now() + w.expires_in * 1000 });
  async function token() {
    if (!ich) return null; const frisch = lies(); if (frisch && frisch.id === ich.id) ich = { ...ich, token: frisch.token, neu: frisch.neu, ab: frisch.ab };   // ein anderer Tab kann schon erneuert haben
    if (ich.ab > Date.now() + 60000) return ich.token;
    return erneuert = erneuert || (async () => {
      const r = await ruf('/auth/v1/token?grant_type=refresh_token', { refresh_token: ich.neu });
      if (r.status === 200) { if (ich) merke({ ...ich, ...marke(r.w) }); return ich && ich.token; }
      if (r.status === 400 || r.status === 401 || r.status === 403) merke(null); return null;
    })().finally(() => { erneuert = null; });
  }
  async function anmelden(name, passwort) {
    name = putz(name); if (name.length < 3) return FEHLER.name;
    const r = await ruf('/auth/v1/token?grant_type=password', { email: await adresse(name), password: passwort });
    if (r.status !== 200) return r.status === 400 ? FEHLER.falsch : r.status === 429 ? 'Zu viele Versuche. Warte ein paar Minuten.' : FEHLER.netz;
    const m = marke(r.w), s = await ruf('/rest/v1/spieler?select=name', undefined, m.token); if (s.status !== 200 || !s.w[0]) return FEHLER.netz;
    merke({ id: r.w.user.id, name: s.w[0].name, version: null, t: null, ...m }); return true;
  }
  return {
    geht, geraet, ich: () => ich, anmelden,
    async anlegen(name, passwort) {
      name = putz(name); if (name.length < 3 || name.length > 20) return FEHLER.name; if (passwort.length < 8) return FEHLER.passwort;
      const r = await ruf('/functions/v1/konto', { was: 'anlegen', name, passwort }); if (r.status !== 200) return FEHLER[r.w && r.w.fehler] || FEHLER.netz;
      return anmelden(name, passwort);
    },
    async abmelden() { const t = await token(); merke(null); if (t) ruf('/auth/v1/logout?scope=local', {}, t); },
    async loeschen() { const t = await token(); if (!t) return FEHLER.netz; const r = await ruf('/functions/v1/konto', { was: 'loeschen' }, t); if (r.status !== 200) return FEHLER.netz; merke(null); return true; },
    setze(version, t) { if (ich) merke({ ...ich, version, t, zuletzt: t == null ? ich.zuletzt : Date.now() }); },
    // undefined: nicht erreichbar, null: noch nichts online
    async hole() { const t = await token(); if (!t) return; const r = await ruf('/rest/v1/staende?select=daten,version', undefined, t); return r.status === 200 ? r.w[0] || null : undefined; },
    async version() { const t = await token(); if (!t) return; const r = await ruf('/rest/v1/staende?select=version', undefined, t); return r.status === 200 ? (r.w[0] ? r.w[0].version : 0) : undefined; },
    // Zahl: neue Version, -1: woanders wurde weitergespielt, undefined: nicht erreichbar
    async sichere(daten, basis, zumSchluss) { daten = JSON.parse(JSON.stringify(daten)); const t = zumSchluss && ich && ich.ab > Date.now() ? ich.token : await token(); if (!t) return; const r = await ruf('/rest/v1/rpc/stand_sichern', { p_daten: { ...daten, geraet }, p_basis: basis }, t, zumSchluss ? { keepalive: true } : {}); return r.status === 200 ? r.w : undefined; },
  };
})();
