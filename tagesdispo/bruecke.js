// Schickt Datum, Tagesziel und gegessene Kalorien an das Widget auf dem Home-Bildschirm. Der Weg führt über ntfy.sh,
// an eine Zufallsadresse, die nur auf diesem Gerät und im Widget steht. Ohne Adresse passiert hier nichts.
(() => {
  "use strict";
  const D = Dispo, { $, h, uhr } = D, ORT = "tagesdispo-widget", GUT = /^tagesdispo-[a-z0-9]{16,40}$/;
  let adresse = null, zuletzt = "", wann = 0, warte = null, laeuft = false, meldung = "";
  try { const a = localStorage.getItem(ORT); if (GUT.test(a)) adresse = a; } catch {}

  const stand = () => JSON.stringify({ t: D.heute(), z: D.S().goal || 0, k: Math.round(D.summe(D.essen(D.heute()), true)) });
  // ntfy.sh hebt Nachrichten 12 Stunden auf, deshalb nach 6 Stunden auch ohne Änderung noch einmal
  const faellig = () => !!adresse && (stand() !== zuletzt || Date.now() - wann > 216e5);
  async function sende() {
    clearTimeout(warte); warte = null;
    if (laeuft || !faellig()) return;
    laeuft = true;
    const s = stand(), an = adresse;
    try {
      const a = await fetch(`https://ntfy.sh/${an}?firebase=no&priority=1`, { method: "POST", body: s, keepalive: true });
      if (!a.ok) throw new Error(a.status);
      if (an === adresse) { zuletzt = s; wann = Date.now(); meldung = `Zuletzt gesendet um ${uhr()} Uhr.`; }
    } catch { if (an === adresse) meldung = "Das Senden hat nicht geklappt. Die App versucht es gleich noch einmal."; }
    laeuft = false; zeige();
    if (faellig()) warte = setTimeout(sende, 30000);
  }
  // Nach jeder Änderung kurz warten, damit mehrere Einträge zusammen hinausgehen
  D.haken.push(() => { if (!warte && !laeuft && faellig()) warte = setTimeout(sende, 2000); });
  // Beim Verlassen der App sofort, sonst hält iOS sie vorher an
  document.addEventListener("visibilitychange", () => { sende(); });
  addEventListener("online", sende);

  function verbinde() {
    const s = $("w-adresse").value.trim();
    if (!GUT.test(s)) { $("w-meldung").textContent = "Das ist keine vollständige Widget-Adresse. Sie beginnt mit tagesdispo-."; return; }
    adresse = s; zuletzt = ""; meldung = "Wird gesendet.";
    try { localStorage.setItem(ORT, s); } catch {}
    Klang.gong(); zeige(); sende();
  }
  function trenne() {
    adresse = null; zuletzt = meldung = ""; clearTimeout(warte); warte = null;
    try { localStorage.removeItem(ORT); } catch {}
    Klang.klack(); zeige();
  }
  let steht = null;
  function zeige() {
    if (steht !== !!adresse) {
      steht = !!adresse;
      $("bruecke").replaceChildren(...(steht ? [
        h("p", {}, "Das Widget ist verbunden. Datum, Tagesziel und gegessene Kalorien gehen an ntfy.sh. Wer die Adresse kennt, kann sie lesen. Alles andere bleibt hier."),
        h("p", { id: "w-meldung", role: "status" }),
        h("div", { class: "schnell" }, h("button", { type: "button", class: "leicht", onclick: trenne }, "Trennen"))
      ] : [
        h("p", {}, "Das Widget zeigt auf dem Home-Bildschirm, wie viele Kalorien heute noch fehlen. Dafür schickt die App Datum, Tagesziel und gegessene Kalorien an den Dienst ntfy.sh. Wer die Adresse kennt, kann diese Zahlen lesen."),
        h("div", { class: "zeile2" }, h("label", {}, "Widget-Adresse", h("input", { id: "w-adresse", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder: "tagesdispo-…", onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); verbinde(); } } })),
          h("button", { type: "button", class: "knopf", onclick: verbinde }, "Verbinden")),
        h("p", { id: "w-meldung", role: "status" })]));
    }
    if (steht) $("w-meldung").textContent = meldung;
  }
  addEventListener("DOMContentLoaded", () => { zeige(); sende(); });
})();
