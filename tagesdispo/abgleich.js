// Hält mehrere Geräte auf demselben Stand. Gemeinsamer Speicher ist ein privates GitHub-Repository des Nutzers,
// der Schlüssel dafür liegt nur auf dem Gerät. Ohne Schlüssel passiert hier nichts.
(() => {
  "use strict";
  const D = Dispo, { $, h, uhr } = D;
  const API = "https://api.github.com", LAGER = "tagesdispo-daten", DATEI = "stand.json", ZUGANG = "tagesdispo-abgleich", BASIS = "tagesdispo-basis";
  // Diese Einstellungen gelten je Gerät
  const EIGEN = ["stumm", "hoert"];
  // Das kennt eine ältere Fassung auf dem anderen Gerät noch nicht. Fehlt es im gemeinsamen Stand, ist es nicht gelöscht
  const NEU = ["schlaf", "sziel", "vorlauf"];
  let zugang = null, basis = null, sha = null, etag = null, laeuft = false, nochmal = false, luecke = false, warte = null, meldung = "", fehler = false;
  try { zugang = JSON.parse(localStorage.getItem(ZUGANG)); basis = JSON.parse(localStorage.getItem(BASIS)); } catch {}

  // --- Zusammenführen: Was hat sich seit dem letzten gemeinsamen Stand hier getan, was dort?
  const flach = x => x && typeof x === "object" && !Array.isArray(x);
  const text = x => JSON.stringify(x, (k, v) => flach(v) ? Object.fromEntries(Object.keys(v).sort().map(n => [n, v[n]])) : v);
  const gleich = (a, b) => text(a) === text(b);
  const name = x => x?.id ?? (typeof x?.u === "string" ? x.u : x?.n);
  const liste = l => Array.isArray(l) && l.every(x => flach(x) && name(x) !== undefined);
  const ZAEHLER = ["water", "ruhe"];
  function misch(b, m, t, weg = []) {
    if (gleich(m, t)) return m;
    if (b !== undefined && gleich(b, m)) return t;
    if (b !== undefined && gleich(b, t)) return m;
    // Auf beiden Seiten geändert. Gelöscht gegen geändert: das Geänderte bleibt
    if (m === undefined || m === null) return t;
    if (t === undefined || t === null) return m;
    if (flach(m) && flach(t)) {
      const o = {};
      for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) { const x = misch(b?.[k], m[k], t[k], [...weg, k]); if (x !== undefined) o[k] = x; }
      return o;
    }
    if (liste(m) && liste(t) && m.length + t.length) {
      const als = l => new Map((liste(l) ? l : []).map(x => [name(x), x])), B = als(b), M = als(m), T = als(t);
      return [...new Set([...M.keys(), ...T.keys()])].map(k => misch(B.get(k), M.get(k), T.get(k), [...weg, k])).filter(x => x !== undefined);
    }
    // Wasser und Ruhe zählen hoch, da gilt beides zusammen
    if (ZAEHLER.includes(weg[0]) && typeof m === "number" && typeof t === "number") return basis ? Math.max(0, m + t - (b || 0)) : Math.max(m, t);
    if (weg[0] === "notes") return m.includes(t) ? m : t.includes(m) ? t : `${t}\n${m}`;
    // Beim allerersten Verbinden gilt der gemeinsame Stand, danach die letzte Änderung auf diesem Gerät
    return b === undefined ? t : m;
  }
  // Auf einem frischen Gerät gibt es nichts zu mischen, auch keine Vorgaben wie die Übungsliste
  const leer = o => !o.plan.length && !o.own.length && !o.gerichte.length && ["food", "gew", "notes", "water", "ruhe", "train", "schlaf"].every(k => !Object.keys(o[k]).length);
  const packe = S => { const o = { ...S }; for (const k of EIGEN) delete o[k]; return JSON.parse(JSON.stringify(o)); };

  // --- GitHub
  const b64 = s => { const u = new TextEncoder().encode(s); let r = ""; for (let i = 0; i < u.length; i += 32768) r += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(r); };
  const ausB64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), c => c.charCodeAt(0)));
  class Panne extends Error {}
  async function ruf(weg, o = {}, schluessel = zugang.schluessel) {
    let a;
    try {
      a = await fetch(API + weg, { ...o, cache: "no-store", signal: AbortSignal.timeout(20000),
        headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", Authorization: "Bearer " + schluessel, ...o.headers } });
    } catch { throw new Panne("Keine Verbindung. Sobald du wieder Internet hast, geht es von selbst weiter."); }
    if (a.status === 401) throw new Panne("GitHub nimmt den Schlüssel nicht an. Er ist abgelaufen oder unvollständig. Trenn die Verbindung und trag einen neuen ein.");
    if (a.status === 429 || (a.status === 403 && a.headers.get("x-ratelimit-remaining") === "0")) throw new Panne("GitHub macht gerade eine Pause. Die App versucht es später noch einmal.");
    if (a.status >= 500) throw new Panne("GitHub antwortet gerade nicht. Die App versucht es später noch einmal.");
    return a;
  }
  const pfad = () => `/repos/${encodeURIComponent(zugang.name)}/${LAGER}`;
  // Liefert den gemeinsamen Stand, null wenn es noch keinen gibt, undefined wenn sich nichts getan hat
  async function hole() {
    const a = await ruf(`${pfad()}/contents/${DATEI}`, etag ? { headers: { "If-None-Match": etag } } : {});
    if (a.status === 304) return undefined;
    if (a.status === 404) { sha = null; etag = null; return null; }
    if (!a.ok) throw new Panne(`Der gemeinsame Stand lässt sich nicht lesen (Fehler ${a.status}).`);
    let j = await a.json(); const neuSha = j.sha;
    // Große Dateien liefert GitHub nur über einen zweiten Weg
    if (!j.content) { const g = await ruf(`${pfad()}/git/blobs/${j.sha}`); if (!g.ok) throw new Panne(`Der gemeinsame Stand lässt sich nicht lesen (Fehler ${g.status}).`); j = await g.json(); }
    let dort = null; try { const roh = JSON.parse(ausB64(j.content)); luecke = false; for (const k of NEU) if (roh[k] === undefined) { luecke = true; if (basis?.[k] !== undefined) roh[k] = basis[k]; } dort = D.pruefe(roh); } catch {}
    if (!dort) throw new Panne(`Die Datei ${DATEI} auf GitHub ist beschädigt. Die Einträge auf diesem Gerät sind sicher.`);
    sha = neuSha; etag = a.headers.get("etag");
    return packe(dort);
  }
  async function schreibe(o) {
    const a = await ruf(`${pfad()}/contents/${DATEI}`, { method: "PUT", body: JSON.stringify({ message: "Abgleich", content: b64(JSON.stringify(o)), ...(sha ? { sha } : {}) }) });
    if (a.status === 409 || a.status === 422) return false; // ein anderes Gerät war schneller
    if (!a.ok) throw new Panne(a.status === 404 || a.status === 403 ? `Der Schlüssel darf nicht in ${LAGER} schreiben. Er braucht dort bei „Contents“ das Recht „Read and write“.` : `Der Abgleich hat nicht geklappt (Fehler ${a.status}).`);
    sha = (await a.json()).content.sha; etag = null;
    return true;
  }
  const merke = o => { basis = o; try { localStorage.setItem(BASIS, JSON.stringify(o)); } catch {} };

  async function gleicheAb() {
    if (!zugang) return;
    // Solange ein Fenster offen ist, bleibt der Stand darunter unverändert
    if (laeuft || document.querySelector("dialog[open]:not(#d-mehr)")) { nochmal = laeuft; if (!laeuft) geplant(); return; }
    laeuft = true; clearTimeout(warte); warte = null; zeige();
    const mit = zugang;
    try {
      for (let i = 0; ; i++) {
        const dort = await hole();
        if (zugang !== mit) return;
        if (dort) {
          const hier = packe(D.S()), neu = !basis && leer(hier) ? dort : misch(basis ?? undefined, hier, dort);
          if (!gleich(neu, hier)) D.setze({ ...neu, ...Object.fromEntries(EIGEN.map(k => [k, D.S()[k]])) });
          merke(dort);
        }
        const jetzt = packe(D.S());
        if (basis && dort !== null && gleich(jetzt, basis) && !(dort && luecke)) break;
        if (await schreibe(jetzt)) { if (zugang === mit) merke(jetzt); break; }
        etag = null;
        if (i === 4) throw new Panne("Ein anderes Gerät speichert gerade. Die App versucht es gleich noch einmal.");
      }
      meldung = `Zuletzt abgeglichen um ${uhr()} Uhr.`; fehler = false;
    } catch (e) {
      if (!(e instanceof Panne)) console.error("Abgleich", e);
      meldung = e instanceof Panne ? e.message : "Der Abgleich hat nicht geklappt."; fehler = true;
    } finally { laeuft = false; zeige(); }
    if (nochmal) { nochmal = false; geplant(); }
  }
  // Nach jeder Änderung kurz warten, dann in einem Rutsch hochladen
  const geplant = () => { if (!zugang) return; clearTimeout(warte); warte = setTimeout(gleicheAb, 5000); };
  D.haken.push(() => { if (zugang && basis && !laeuft && !gleich(packe(D.S()), basis)) { if (!warte) geplant(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden || warte) gleicheAb(); });
  addEventListener("online", gleicheAb);
  setInterval(() => { if (!document.hidden) gleicheAb(); }, 60000);

  // --- Verbinden und Trennen
  async function verbinde() {
    const s = $("g-schluessel").value.trim(), knopf = $("g-verbinden");
    const sag = t => { $("g-meldung").textContent = t; };
    if (!/^(github_pat_|ghp_)\w{20,}$/.test(s)) return sag("Das sieht nicht nach einem vollständigen Schlüssel aus. Er beginnt mit github_pat_.");
    knopf.disabled = true; sag("Wird geprüft.");
    try {
      const ich = await ruf("/user", {}, s); if (!ich.ok) throw new Panne(`GitHub hat den Schlüssel abgelehnt (Fehler ${ich.status}).`);
      const wer = (await ich.json()).login, r = await ruf(`/repos/${encodeURIComponent(wer)}/${LAGER}`, {}, s);
      if (r.status === 404) throw new Panne(`Der Schlüssel findet ${LAGER} nicht. Leg es zuerst an (Schritt 1) und wähl es beim Schlüssel aus (Schritt 2).`);
      if (!r.ok) throw new Panne(`GitHub hat den Zugriff abgelehnt (Fehler ${r.status}).`);
      // Gewicht und Tagebuch gehören nicht ins öffentliche Netz
      if ((await r.json()).private !== true) throw new Panne(`${LAGER} ist öffentlich, jeder könnte deine Einträge lesen. Stell es auf GitHub erst auf „Private“.`);
      zugang = { name: wer, schluessel: s }; basis = null; sha = etag = null;
      localStorage.setItem(ZUGANG, JSON.stringify(zugang)); localStorage.removeItem(BASIS);
      Klang.gong(); await gleicheAb();
    } catch (e) { sag(e instanceof Panne ? e.message : "Das hat nicht geklappt."); }
    knopf.disabled = false;
  }
  function trenne() {
    zugang = basis = sha = etag = null; clearTimeout(warte); warte = null; meldung = ""; fehler = false;
    try { localStorage.removeItem(ZUGANG); localStorage.removeItem(BASIS); } catch {}
    Klang.klack(); zeige();
  }
  const link = (u, t) => h("a", { href: u, target: "_blank", rel: "noopener" }, t);
  let steht = null;
  function zeige() {
    const box = $("abgleich"), an = !!zugang;
    if (steht !== an) {
      steht = an;
      box.replaceChildren(...(an ? [
        h("p", {}, "Dieses Gerät ist verbunden. Änderungen kommen nach wenigen Sekunden auf deinen anderen Geräten an. Tonaufnahmen bleiben auf dem Gerät, auf dem du sie gemacht hast."),
        h("p", { id: "g-meldung", role: "status" }),
        h("div", { class: "schnell" }, h("button", { type: "button", class: "knopf2", onclick: () => { Klang.klack(); gleicheAb(); } }, "Jetzt abgleichen"),
          h("button", { type: "button", class: "knopf2", onclick: async () => { try { await navigator.clipboard.writeText(zugang.schluessel); $("g-meldung").textContent = "Kopiert. Füg den Schlüssel jetzt auf dem anderen Gerät an derselben Stelle ein."; } catch { $("g-meldung").textContent = "Das Kopieren hat nicht geklappt."; } } }, "Schlüssel für anderes Gerät kopieren"),
          h("button", { type: "button", class: "leicht", onclick: trenne }, "Trennen"))
      ] : [
        h("p", {}, "iPad und iPhone können denselben Stand zeigen. Als gemeinsamer Speicher dient ein privates Repository in deinem GitHub-Konto, das nur du sehen kannst."),
        h("ol", {}, h("li", {}, link(`https://github.com/new?name=${LAGER}&visibility=private`, "Repository anlegen"), `. Name ${LAGER} und „Private“ sind schon eingetragen.`),
          h("li", {}, link("https://github.com/settings/personal-access-tokens/new?name=Tagesdispo&contents=write", "Schlüssel erstellen"), `. Bei „Repository access“ nur ${LAGER} auswählen. Bei „Permissions“ muss „Contents“ auf „Read and write“ stehen.`),
          h("li", {}, "Schlüssel hier einfügen, auf jedem Gerät denselben.")),
        h("div", { class: "zeile2" }, h("label", {}, "Schlüssel", h("input", { id: "g-schluessel", type: "password", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder: "github_pat_…", onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); verbinde(); } } })),
          h("button", { type: "button", class: "knopf", id: "g-verbinden", onclick: verbinde }, "Verbinden")),
        h("p", { id: "g-meldung", role: "status" })]));
    }
    if (an) $("g-meldung").textContent = laeuft && !meldung ? "Wird abgeglichen." : meldung;
    $("z-wo").textContent = an ? "Deine Einträge liegen auf deinen verbundenen Geräten und in deinem privaten GitHub-Repository. Tonaufnahmen liegen nur auf dem jeweiligen Gerät und sind auch in der Sicherung nicht enthalten."
      : "Alles liegt nur auf diesem Gerät. Wenn du die App löschst, sind die Einträge weg. Sichere sie ab und zu als Datei. Tonaufnahmen sind in der Sicherung nicht enthalten.";
    $("mehr").classList.toggle("stoerung", an && fehler);
  }
  globalThis.Abgleich = { misch, gleicheAb };
  addEventListener("DOMContentLoaded", () => { zeige(); gleicheAb(); });
})();
