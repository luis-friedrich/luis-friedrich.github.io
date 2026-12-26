// Auswertung der Aufnahmen: abtippen, vergessenes Essen finden und eintragen. Alles passiert auf dem Gerät.
(() => {
  "use strict";
  const D = Dispo, { $, h, nf, plus, heute } = D;
  let arbeiter = null, laeuft = null, schluss = null, stand = "";
  const schlange = [];
  const kann = "Worker" in window && "WebAssembly" in window && !!(window.OfflineAudioContext || window.webkitOfflineAudioContext);

  function zeige(anteil) {
    const S = D.S(), box = $("h-status");
    if (!kann) { box.replaceChildren(); return; }
    if (!S.ohr) {
      box.replaceChildren(h("p", {}, "Erzähl einfach, was du gegessen hast. Die App kann Aufnahmen abtippen und vergessenes Essen selbst eintragen."),
        h("div", { class: "hebel" }, h("button", { type: "button", class: "knopf2", onclick: () => { S.ohr = true; Klang.lampe(); D.sichern(); zeige(); offene(); } }, "Auswertung einschalten")),
        h("p", { class: "klein" }, "Dafür lädt die App bei der ersten Aufnahme ein Sprachmodell (rund 80 MB, am besten im WLAN) von huggingface.co. Deine Aufnahmen bleiben auf dem Gerät."));
      return;
    }
    box.replaceChildren(...(stand ? [h("p", { role: "status" }, stand)] : []), ...(anteil !== undefined ? [h("div", { class: "balken" }, h("i", { style: `width:${Math.round(anteil * 100)}%` }))] : []),
      ...(!laeuft ? [h("div", { class: "hebel" }, h("span", { class: "klein" }, "Aufnahmen werden automatisch ausgewertet."), h("button", { type: "button", class: "leicht", onclick: () => { S.ohr = false; stand = ""; Klang.klack(); D.sichern(); zeige(); D.tonNeu(); } }, "Ausschalten"))] : []));
  }
  // Aufnahme als Zahlenreihe mit 16.000 Werten pro Sekunde, so erwartet es das Modell
  async function alsReihe(daten) {
    const c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 16000), b = await c.decodeAudioData(daten.slice(0));
    let r = b.getChannelData(0);
    if (b.numberOfChannels > 1) { const z = b.getChannelData(1); r = r.map((x, i) => (x + z[i]) / 2); }
    if (Math.abs(b.sampleRate - 16000) < 1) return r.slice();
    const f = b.sampleRate / 16000, aus = new Float32Array(Math.floor(r.length / f));
    for (let i = 0; i < aus.length; i++) { const p = i * f, k = Math.floor(p); aus[i] = r[k] + ((r[k + 1] ?? r[k]) - r[k]) * (p - k); }
    return aus;
  }
  function frag(ton, id) {
    return new Promise((ja, nein) => {
      if (!arbeiter) { arbeiter = new Worker("hoer-arbeiter.js", { type: "module" }); }
      arbeiter.onerror = e => { arbeiter?.terminate(); arbeiter = null; nein(e.message || "Fehler"); };
      arbeiter.onmessage = e => {
        const m = e.data;
        if (m.laedt !== undefined) { stand = m.laedt < 1 ? "Das Sprachmodell wird geladen, das passiert nur einmal." : "Das Sprachmodell wird gestartet."; zeige(m.laedt); }
        else if (m.hoert) { stand = "Die Aufnahme wird abgetippt. Du kannst die App so lange weiter benutzen."; zeige(); }
        else if (m.fehler) nein(m.fehler); else ja(m.text);
      };
      arbeiter.postMessage({ id, ton }, [ton.buffer]);
    });
  }
  // Bei Lachen, Musik oder Stille wiederholt sich das Modell oder erfindet Abspanntexte
  const sauber = t => t.replace(/(.{1,40}?[\s,.!?]+)\1{4,}/gsu, "$1").replace(/[^.!?]*(untertitel|amara\.org|fürs zuschauen|bis zum nächsten mal)[^.!?]*[.!?]*/giu, "").replace(/\s+/g, " ").trim();
  async function naechste() {
    if (laeuft || !schlange.length) return;
    laeuft = schlange.shift(); clearTimeout(schluss); stand = "Die Aufnahme wird vorbereitet."; zeige(); D.tonNeu();
    const a = laeuft;
    try {
      const ton = await alsReihe(a.daten);
      a.text = ton.some(x => Math.abs(x) > .01) ? sauber(await frag(ton, a.id)) : "";
      eintragen(a); await D.tonSichern(a); stand = "";
    } catch (e) {
      console.warn("Auswertung", e);
      // Der Arbeiter lädt sonst im Hintergrund weiter und meldet sich noch einmal
      arbeiter?.terminate(); arbeiter = null;
      stand = navigator.onLine ? "Die Auswertung hat nicht geklappt. Tipp bei der Aufnahme auf Auswerten, um es noch einmal zu versuchen." : "Für die erste Auswertung brauchst du Internet. Tipp später bei der Aufnahme auf Auswerten.";
    }
    laeuft = null; zeige(); D.tonNeu(); globalThis.Archiv?.zeige();
    if (schlange.length) naechste();
    // Speicher wieder freigeben, wenn nichts mehr kommt
    else schluss = setTimeout(() => { arbeiter?.terminate(); arbeiter = null; }, 45000);
  }
  const rein = a => { if (!schlange.includes(a) && laeuft !== a) { schlange.push(a); naechste(); } };
  // Beim Einschalten die heutigen Aufnahmen nachholen
  async function offene() { try { for (const a of await D.alleTon()) if (a.text === undefined && a.tag === D.tag()) rein(a); } catch {} }

  const menge = e => `${nf.format(e.g)} ${e.ml ? "ml" : "g"} ${e.name}`;
  function eintragen(a) {
    const S = D.S(), neu = [], da = [];
    for (const x of Rechner.erzaehlt(a.text, D.vorrat())) {
      const t = plus(a.tag, x.tage); if (t > heute()) continue;
      const u = a.zeit, mahl = x.mahl ?? (u < "10:30" ? 0 : u < "14:30" ? 1 : u < "17:30" ? 3 : 2);
      const alt = D.essen(t).find(e => e.name === x.f.n && (x.mahl === null || e.meal === mahl));
      // Schon eingetragen: nicht doppelt. War es nur geplant, gilt es jetzt als gegessen
      if (alt) { if (alt.eaten) da.push(alt.name); else { alt.eaten = true; neu.push({ t, id: alt.id, name: alt.name, g: alt.g, ml: alt.ml, plan: true }); } continue; }
      const [e] = D.eintraege([{ f: x.f, g: x.g }], mahl, true); (S.food[t] ||= []).push(e); neu.push({ t, id: e.id, name: e.name, g: e.g, ml: e.ml });
    }
    a.essen = neu; a.schon = da;
    if (!neu.length) return;
    Klang.kasse(); D.sichern();
    D.melde(`Aus deiner Aufnahme eingetragen: ${neu.map(menge).join(", ")}.`, "Rückgängig", () => zurueck(a));
  }
  const stehtNoch = a => (a.essen || []).filter(x => D.essen(x.t).some(e => e.id === x.id && e.eaten));
  async function zurueck(a) {
    const S = D.S();
    for (const x of a.essen || []) { const e = D.essen(x.t).find(y => y.id === x.id); if (!e) continue; if (x.plan) e.eaten = false; else S.food[x.t] = D.essen(x.t).filter(y => y !== e); }
    a.essen = []; Klang.klack(); D.sichern(); try { await D.tonSichern(a); } catch {} D.tonNeu();
  }
  function karte(a) {
    if (laeuft?.id === a.id || schlange.some(x => x.id === a.id)) return [h("small", {}, "Wird ausgewertet …")];
    if (a.text === undefined) return D.S().ohr && kann ? [h("button", { type: "button", class: "leicht", style: "padding-left:0", onclick: () => rein(a) }, "Auswerten")] : [];
    const l = stehtNoch(a);
    return [h("div", { class: "abschrift papier" }, h("p", {}, a.text ? `„${a.text}“` : "Es war nichts zu verstehen."),
      l.length ? h("p", {}, h("b", {}, "Eingetragen: "), l.map(menge).join(", ")) : null,
      a.schon?.length ? h("p", {}, `Stand schon in der Liste: ${a.schon.join(", ")}`) : null,
      l.length ? h("button", { type: "button", class: "tinte", onclick: () => zurueck(a) }, "Rückgängig machen") : null)];
  }
  globalThis.Hoeren = { karte, sauber, neu: a => { if (D.S().ohr && kann) rein(a); }, eintragen };
  addEventListener("DOMContentLoaded", () => zeige());
})();
