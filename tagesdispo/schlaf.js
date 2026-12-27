// Schlaf: Nächte eintragen, Gewohnheiten zeigen und mit dem übrigen Tag vergleichen.
// Eine Nacht gehört zu dem Tag, an dem man aufwacht.
(() => {
  "use strict";
  const D = Dispo, { $, h, nf, plus, datum, heute, uhr, melde } = D, { hhmm, minuten } = Melder;
  const ERHOLT = [[1, "Gerädert"], [2, "Müde"], [3, "Geht so"], [4, "Gut"], [5, "Topfit"]];
  const nacht = t => D.S().schlaf[t] || {};
  // Schlafdauer in Minuten, ohne die Zeit bis zum Einschlafen
  const dauer = n => n.i && n.a ? ((minuten(n.a) - minuten(n.i) + 1440) % 1440 || 1440) - (n.l || 0) : n.d || null;
  const lang = m => { m = Math.round(m); const s = Math.floor(m / 60), r = m % 60; return [s ? `${s} Std.` : "", r || !s ? `${r} Min.` : ""].filter(Boolean).join(" "); };
  const wtagName = t => datum(t).toLocaleDateString("de-DE", { weekday: "long" });
  const mittel = l => l.reduce((a, b) => a + b, 0) / l.length;
  const mitte = l => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  // Schlafenszeiten werden ab Mittag gezählt, sonst ergäben 23:30 und 0:30 im Schnitt den Mittag
  const abMittag = z => (minuten(z) + 720) % 1440, zurueck = m => hhmm(m + 720);
  const naechte = (n, bis = heute()) => { const l = []; for (let i = n - 1; i >= 0; i--) l.push(plus(bis, -i)); return l; };
  const mitDauer = l => l.filter(t => dauer(nacht(t)));
  // Übliche Zeiten der letzten vier Wochen
  function ueblich(vor = heute()) {
    const l = naechte(28, plus(vor, -1)).map(nacht), i = l.filter(n => n.i).map(n => abMittag(n.i)), a = l.filter(n => n.a).map(n => minuten(n.a)), e = l.filter(n => n.l !== undefined).map(n => n.l);
    return { i: i.length ? zurueck(Math.round(mitte(i) / 5) * 5) : null, a: a.length ? hhmm(Math.round(mitte(a) / 5) * 5) : null, l: e.length ? Math.round(mitte(e)) : 15, n: a.length };
  }
  const beschreibe = n => { const d = dauer(n); return [d ? `${lang(d)} geschlafen` : "", n.i && n.a ? `von ${hhmm(minuten(n.i) + (n.l || 0))} bis ${n.a}` : n.i ? `hingelegt um ${n.i}` : n.a ? `aufgewacht um ${n.a}` : ""].filter(Boolean).join(", "); };

  function setze(t, n) {
    const S = D.S(), o = {}; for (const k of ["i", "l", "a", "d", "f"]) if (n[k] !== undefined && n[k] !== null && n[k] !== "") o[k] = n[k];
    if (o.i && o.a) delete o.d;
    if (Object.keys(o).length) S.schlaf[t] = o; else delete S.schlaf[t];
  }
  // Neues ergänzt, was für die Nacht schon da ist
  function ergaenze(alt, neu) {
    const n = { ...alt };
    if (neu.i) { n.i = neu.i; delete n.l; delete n.d; }
    if (neu.a) { n.a = neu.a; delete n.d; }
    if (neu.l !== undefined) n.l = neu.l;
    if (neu.f) n.f = neu.f;
    if (neu.d && !(n.i && n.a)) { if (n.a) { n.i = hhmm(minuten(n.a) - neu.d); n.l = 0; } else if (n.i) n.a = hhmm(minuten(n.i) + (n.l || 0) + neu.d); else n.d = neu.d; }
    return n;
  }

  // --- Abends und morgens ein Tipp
  // Ab Mittag zählt das Hinlegen zur Nacht auf morgen, davor zu heute. So stimmt es auch nach Mitternacht und nach einem Nachtdreh
  const naechsteNacht = () => uhr() >= "12:00" ? plus(heute(), 1) : heute();
  function lichtAus() {
    const t = naechsteNacht(), alt = D.S().schlaf[t], z = uhr(); setze(t, { ...ergaenze(alt || {}, { i: z }), a: undefined }); Klang.schott(); D.sichern();
    melde(`Gute Nacht. Hingelegt um ${z} Uhr.`, "Rückgängig", () => { setze(t, alt || {}); Klang.klack(); D.sichern(); });
  }
  function binWach() {
    const t = heute(), alt = nacht(t); setze(t, { ...alt, a: uhr() }); Klang.lampe(); D.sichern(); dialog(t);
  }
  // Bis 13 Stunden nach dem Hinlegen ist ein Tipp auf „Bin wach“ glaubhaft, später fragt die App nach der Uhrzeit
  const liegtNoch = () => { const n = nacht(heute()); return !!n.i && !n.a && (minuten(uhr()) - minuten(n.i) + 1440) % 1440 <= 780; };
  // Wann muss ich ins Bett? Vom ersten Punkt am Morgen zurückgerechnet
  function abend(tag) {
    const S = D.S(), m = plus(tag, 1), u = ueblich(plus(tag, 1));
    const p = S.plan.filter(x => x.time && x.time >= "03:00" && x.time < "13:00" && D.giltAm(x, m)).sort((a, b) => a.time < b.time ? -1 : 1)[0];
    let auf, grund;
    if (p) { const steh = /aufsteh|aufwach|wecker/i.test(p.text); auf = minuten(p.time) - (steh ? 0 : S.vorlauf); grund = steh ? `Aufstehen um ${p.time}` : `${p.text} um ${p.time}`; }
    else if (u.n >= 3) { auf = minuten(u.a); grund = null; } else return null;
    return { auf: hhmm(auf), bett: hhmm(auf - S.sziel - u.l), grund };
  }

  // --- Zeilen im Ablauf auf der Station Heute
  function zeile(kopf, name, klein, tu, knopf) {
    return h("div", { class: "zeile nacht" }, h("i", { class: "mond", "aria-hidden": "true" }),
      h("div", { class: "nachtzeile" }, h("button", { type: "button", onclick: tu }, h("time", {}, kopf), h("span", { class: "name" }, name, klein ? h("small", {}, klein) : null)), knopf || null));
  }
  const taste = (text, tu, art = "knopf2") => h("button", { type: "button", class: art, onclick: tu }, text);
  function zeilen(t) {
    const n = nacht(t), u = uhr(), jetzt = t === heute(), aus = {};
    if (t > heute()) return aus;
    const auf = () => { Klang.klack(); dialog(t); };
    if (n.a || n.d) aus.oben = zeile(n.a || "", n.a ? "Aufgewacht" : "Geschlafen", [dauer(n) ? lang(dauer(n)) + " Schlaf" : "Wann lagst du im Bett?", n.f ? ERHOLT[n.f - 1][1].toLowerCase() : ""].filter(Boolean).join(", "), auf);
    else if (n.i && jetzt) aus.oben = zeile(n.i, "Hingelegt", null, auf, liegtNoch() ? taste("Bin wach", binWach, "knopf") : taste("Eintragen", auf));
    else if (jetzt && u < "04:00") aus.oben = zeile("", "Noch wach?", null, auf, taste("Licht aus", lichtAus));
    else aus.oben = zeile(n.i || "", jetzt ? "Wie war die Nacht?" : "Schlaf", n.i ? "Aufwachzeit fehlt noch" : jetzt ? null : "nicht eingetragen", auf, jetzt ? taste("Eintragen", auf) : null);
    if (jetzt && u >= "18:00") {
      const m = nacht(plus(t, 1)), a = abend(t);
      aus.unten = m.i ? zeile(m.i, "Hingelegt", "Gute Nacht.", () => { Klang.klack(); dialog(plus(t, 1)); })
        : zeile(a?.bett || "", a ? "Schlafenszeit" : "Schlafen", a ? `für ${lang(D.S().sziel)} Schlaf bis ${a.auf}` : null, () => { Klang.klack(); D.seite("ruhe"); }, taste("Licht aus", lichtAus));
    }
    return aus;
  }
  // Ein Satz für den Wächter: morgens zur Nacht, abends zur Schlafenszeit
  function satz(t) {
    if (t !== heute()) return "";
    const n = nacht(t), d = dauer(n), u = uhr(), z = D.S().sziel;
    if (u >= "19:00") { const a = abend(t); return a && !nacht(plus(t, 1)).i ? `Leg dich um ${a.bett} Uhr hin, dann schaffst du ${lang(z)}.` : ""; }
    if (u < "12:00" && d) return d < z - 60 ? `Nur ${lang(d)} Schlaf. Geh es ruhig an.` : `${lang(d)} geschlafen. Gut.`;
    return "";
  }
  const vorlesen = t => { const d = dauer(nacht(t)); if (!d) return ""; const s = Math.floor(d / 60), m = Math.round(d % 60); return `Geschlafen: ${s === 1 ? "eine Stunde" : `${s} Stunden`}${m ? ` und ${m} Minuten` : ""}.`; };

  // --- Eintragen
  let sT = null, sF = null, sL = null;
  const LIEGEN = [[0, "Sofort"], [15, "15 Min."], [30, "30 Min."], [60, "1 Stunde"]];
  function liesDialog() { const n = { i: $("sl-i").value || undefined, a: $("sl-a").value || undefined, f: sF || undefined }; if (sL !== null && n.i) n.l = sL; if (!n.i || !n.a) { const d = nacht(sT).d; if (d) n.d = d; } return n; }
  function dialogDauer() {
    const n = liesDialog(), d = n.i && n.a ? dauer(n) : null;
    $("sl-aus").textContent = d && d > 0 ? lang(d) : n.d ? lang(n.d) : ""; $("sl-ok").disabled = !(n.i || n.a || n.f || n.d) || d !== null && (d <= 0 || d > 960);
    $("sl-hinweis").textContent = d !== null && (d <= 0 || d > 960) ? "Die Zeiten passen nicht zusammen. Schau noch mal auf die Uhrzeiten." : "";
  }
  function dialog(t) {
    const n = nacht(t), u = ueblich(t), neu = !n.i && !n.a && !n.d;
    sT = t; sF = n.f || null; sL = n.l ?? null;
    $("ds-nacht").textContent = `Nacht auf ${wtagName(t)}`;
    $("sl-i").value = n.i || (neu ? u.i || "23:00" : ""); $("sl-a").value = n.a || (!n.d && t <= heute() ? u.a || "07:00" : "");
    const l = [...LIEGEN]; if (sL !== null && !l.some(x => x[0] === sL)) { l.push([sL, `${sL} Min.`]); l.sort((a, b) => a[0] - b[0]); }
    $("sl-l").replaceChildren(...D.wahlFelder("sl-l", l, sL, v => { sL = v; dialogDauer(); }));
    $("sl-f").replaceChildren(...D.wahlFelder("sl-f", ERHOLT, sF, v => { sF = v; dialogDauer(); }));
    $("sl-weg").hidden = !D.S().schlaf[t]; dialogDauer(); $("d-schlaf").showModal();
  }
  for (const k of ["sl-i", "sl-a"]) $(k).addEventListener("input", dialogDauer);
  $("d-schlaf").querySelector("form").addEventListener("submit", () => { setze(sT, liesDialog()); Klang.lampe(); D.sichern(); });
  $("sl-weg").addEventListener("click", () => { delete D.S().schlaf[sT]; $("d-schlaf").close(); Klang.klack(); D.sichern(); });

  // --- Tafel auf der Station Ruhe
  let blick = null; // angetippte Nacht im Verlauf
  function zeigeSchlaf() {
    const S = D.S(), t = D.tag() > heute() ? heute() : D.tag(), n = nacht(t), d = dauer(n);
    $("sl-titel").textContent = `Nacht auf ${t === heute() ? "heute" : wtagName(t)}`;
    $("sl-uhr").replaceChildren(...(d ? `${Math.floor(d / 60)}:${String(Math.round(d % 60)).padStart(2, "0")}` : "-:--").split("").map(c => h("i", c === ":" ? { class: "punkt" } : {}, c)));
    $("sl-uhr").setAttribute("aria-label", d ? `${lang(d)} geschlafen` : "Noch nicht eingetragen");
    $("sl-text").textContent = n.i || n.a ? [n.i ? `Hingelegt um ${n.i}` : "", n.a ? `aufgewacht um ${n.a}` : "", n.f ? ERHOLT[n.f - 1][1].toLowerCase() : ""].filter(Boolean).join(", ") : d ? "" : "Trag ein, wann du dich hingelegt hast und wann du aufgewacht bist.";
    $("sl-neu").textContent = D.S().schlaf[t] ? "Ändern" : "Eintragen"; $("sl-neu").onclick = () => { Klang.klack(); dialog(t); };
    const u = uhr(), offen = liegtNoch(), liegt = nacht(plus(heute(), 1)).i && u >= "12:00", da = nacht(heute());
    $("sl-licht").textContent = offen ? "Bin wach" : "Licht aus"; $("sl-licht").onclick = offen ? binWach : lichtAus;
    $("sl-licht").hidden = !offen && (!!liegt || u >= "12:00" && u < "18:00" || u < "12:00" && !!(da.i || da.a || da.d));
    const a = abend(heute());
    $("sl-abend").textContent = liegt ? `Hingelegt um ${nacht(plus(heute(), 1)).i} Uhr. Gute Nacht.` : a ? `${u < "04:00" ? "Heute Nacht" : "Heute Abend"} um ${a.bett} hinlegen, dann sind es ${lang(S.sziel)} Schlaf bis ${a.auf}.${a.grund ? ` Morgen steht an: ${a.grund}.` : ""}` : "";
    verlauf(); zahlen(); befund();
  }
  // Verlauf der letzten 14 Nächte: oben Abend, unten Morgen. Jeder Balken reicht vom Einschlafen bis zum Aufwachen
  function verlauf() {
    const box = $("sl-verlauf"), T = naechte(14), l = T.filter(t => nacht(t).i && nacht(t).a);
    box.hidden = l.length < 2; if (box.hidden) return;
    const oben = t => abMittag(nacht(t).i), unten = t => oben(t) + (nacht(t).l || 0) + dauer(nacht(t));
    const lo = Math.floor((Math.min(...l.map(oben)) - 10) / 60) * 60, hi = Math.ceil((Math.max(...l.map(unten)) + 10) / 60) * 60, B = 340, H = 214, L = 40, R = 6, O = 12, U = 26, sch = hi - lo > 14 * 60 ? 180 : 120;
    const br = (B - L - R) / 14, x = i => L + i * br, y = m => O + (m - lo) / (hi - lo) * (H - O - U), f = v => v.toFixed(1); let s = "";
    for (let m = Math.ceil(lo / sch) * sch; m <= hi; m += sch) s += `<path class="gitter" d="M${L} ${f(y(m))}H${B - R}"/><text x="${L - 5}" y="${f(y(m) + 4)}" text-anchor="end">${zurueck(m).replace(/^0/, "")}</text>`;
    const g = l.length >= 4 ? [mitte(l.map(oben)), mitte(l.map(unten))] : [];
    T.forEach((t, i) => {
      const n = nacht(t), d = dauer(n);
      if (n.i && n.a) {
        if (n.l) s += `<path class="liegt" d="M${f(x(i) + br / 2)} ${f(y(oben(t)))}V${f(y(oben(t) + n.l))}"/>`;
        s += `<rect class="schlief${t === blick ? " an" : ""}" x="${f(x(i) + 3)}" y="${f(y(oben(t) + (n.l || 0)))}" width="${f(br - 6)}" height="${f(Math.max(3, y(unten(t)) - y(oben(t) + (n.l || 0))))}" rx="3"/>`;
      } else if (d) s += `<text x="${f(x(i) + br / 2)}" y="${f(H - U - 6)}" text-anchor="middle">${Math.round(d / 60)}h</text>`;
      s += `<text x="${f(x(i) + br / 2)}" y="${H - 8}" text-anchor="middle"${t === heute() ? ' class="heute"' : ""}>${D.TAGE[D.wtag(t)][0]}</text>`;
    });
    for (const m of g) s += `<path class="soll" d="M${L} ${f(y(m))}H${B - R}"/>`;
    T.forEach((t, i) => { s += `<rect class="griff" data-t="${t}" x="${f(x(i))}" y="0" width="${f(br)}" height="${H}" role="button" tabindex="0" aria-label="${wtagName(t)}, ${D.datumKurz(t)}: ${beschreibe(nacht(t)) || "nichts eingetragen"}"/>`; });
    box.innerHTML = `<svg viewBox="0 0 ${B} ${H}" role="group" aria-label="Schlaf der letzten 14 Nächte">${s}</svg>`;
    const n = blick && T.includes(blick) ? blick : null;
    box.append(h("p", { role: "status" }, n ? `${wtagName(n)}, ${D.datumKurz(n)}: ${beschreibe(nacht(n)) || "nichts eingetragen"}. ` : g.length ? "Gestrichelt: deine üblichen Zeiten. Tipp auf eine Nacht." : "Tipp auf eine Nacht.",
      n ? h("button", { type: "button", class: "tinte", onclick: () => { Klang.klack(); dialog(n); } }, nacht(n).i || nacht(n).a || nacht(n).d ? "Ändern" : "Eintragen") : null));
  }
  const tippe = e => { const t = e.target.closest?.("[data-t]")?.dataset.t; if (!t || e.type === "keydown" && !["Enter", " "].includes(e.key)) return; e.preventDefault(); blick = t; Klang.klack(); verlauf(); $("sl-verlauf").querySelector(`[data-t="${t}"]`)?.focus({ preventScroll: true }); };
  $("sl-verlauf").addEventListener("click", tippe); $("sl-verlauf").addEventListener("keydown", tippe);
  function zahlen() {
    const l = naechte(14), m = mitDauer(l), box = $("sl-zahlen"), S = D.S();
    if (m.length < 3) { box.replaceChildren(h("p", { class: "klein" }, `Ab drei Nächten siehst du hier deinen Schnitt.${m.length ? ` Eingetragen: ${m.length}.` : ""}`)); return; }
    const i = l.map(nacht).filter(n => n.i).map(n => abMittag(n.i)), a = l.map(nacht).filter(n => n.a).map(n => minuten(n.a)), streu = x => Math.round(mittel(x.map(v => Math.abs(v - mittel(x)))) / 5) * 5;
    const feld = (n, w, k) => h("div", {}, h("dt", {}, n), h("dd", {}, w), k ? h("dd", { class: "zusatz" }, k) : null);
    const woche = mitDauer(naechte(7)), konto = woche.reduce((s, t) => s + dauer(nacht(t)) - S.sziel, 0);
    box.replaceChildren(h("dl", { class: "werte" }, feld("Im Schnitt", lang(mittel(m.map(t => dauer(nacht(t))))), `Ziel ${lang(S.sziel)}`),
      i.length > 2 ? feld("Hingelegt", zurueck(mittel(i)), streu(i) ? `± ${lang(streu(i))}` : "immer gleich") : null, a.length > 2 ? feld("Aufgewacht", hhmm(mittel(a)), streu(a) ? `± ${lang(streu(a))}` : "immer gleich") : null),
      woche.length > 1 ? h("p", {}, konto <= -30 ? `In den letzten 7 Tagen fehlen dir ${lang(-konto)} Schlaf zum Ziel` : konto >= 30 ? `In den letzten 7 Tagen hast du ${lang(konto)} mehr geschlafen als dein Ziel` : "In den letzten 7 Tagen hast du dein Schlafziel getroffen", woche.length < 7 ? `, gerechnet aus ${woche.length} eingetragenen Nächten.` : ".") : "");
  }

  // --- Was auffällt: Gewohnheiten und Vergleiche mit Essen, Training und Ruhe
  const ALKOHOL = /bier|wein|sekt|spritz|schnaps|gin tonic|radler/i, KEINALK = /alkoholfrei/i, KOFFEIN = /kaffee|cappuccino|latte|espresso|flat white|energydrink|\bmate\b|^cola/i;
  function gruppen(l, wert, teil) { const a = [], b = []; for (const t of l) { const w = wert(t); if (w === null || w === undefined) continue; const g = teil(t); if (g === null) continue; (g ? a : b).push(w); } return a.length >= 4 && b.length >= 4 ? mittel(a) - mittel(b) : null; }
  function befunde() {
    const S = D.S(), l = naechte(60), aus = [], schlief = t => dauer(nacht(t)), fit = t => nacht(t).f ?? null, vor = t => plus(t, -1), ass = t => D.essen(t).filter(e => e.eaten);
    // Später oder früher als in der Vorwoche
    const i1 = naechte(7).map(nacht).filter(n => n.i).map(n => abMittag(n.i)), i0 = naechte(7, plus(heute(), -7)).map(nacht).filter(n => n.i).map(n => abMittag(n.i));
    if (i1.length >= 4 && i0.length >= 4) { const u = mittel(i1) - mittel(i0); if (Math.abs(u) >= 20) aus.push(`Du legst dich gerade ${lang(Math.abs(u))} ${u > 0 ? "später" : "früher"} hin als in der Woche davor.`); }
    const frei = t => D.wtag(t) >= 5, w = gruppen(l, t => nacht(t).a ? minuten(nacht(t).a) : null, frei);
    if (w !== null && Math.abs(w) >= 30) aus.push(`Am Wochenende wachst du ${lang(Math.abs(w))} ${w > 0 ? "später" : "früher"} auf als unter der Woche.`);
    // Vergleiche brauchen auf jeder Seite mindestens vier Tage und einen spürbaren Unterschied
    const vergleich = (d, grenze, satz) => { if (d !== null && Math.abs(d) >= grenze) aus.push(satz(d > 0, Math.abs(d))); };
    const genug = mitDauer(l).map(schlief), halb = genug.length >= 8 ? Math.floor(mitte(genug) / 30) * 30 : null;
    if (halb) {
      vergleich(gruppen(l.filter(t => t < heute()), t => { const k = D.summe(ass(t)); return k >= 800 ? k : null; }, t => schlief(t) ? schlief(t) >= halb : null), 120, (m, d) => `Nach Nächten mit mindestens ${lang(halb)} isst du am nächsten Tag rund ${nf.format(Math.round(d / 10) * 10)} kcal ${m ? "mehr" : "weniger"}.`);
      vergleich(gruppen(l, fit, t => schlief(t) ? schlief(t) >= halb : null), .5, m => m ? `Ab ${lang(halb)} Schlaf fühlst du dich deutlich erholter.` : `Länger als ${lang(halb)} zu schlafen macht dich nicht fitter, eher im Gegenteil.`);
    }
    const spaet = l.filter(t => nacht(t).i).map(t => abMittag(nacht(t).i)), grenze = spaet.length >= 8 ? mitte(spaet) : null;
    if (grenze) vergleich(gruppen(l, fit, t => nacht(t).i ? abMittag(nacht(t).i) <= grenze : null), .5, m => `Wenn du dich ${m ? "bis" : "nach"} ${zurueck(Math.round(grenze / 15) * 15)} Uhr hinlegst, bist du morgens fitter.`);
    // Was war am Tag davor? Tage ganz ohne Essen in der Liste sagen nichts über Kaffee und Alkohol
    for (const [name, war] of [["mit Alkohol", t => ass(vor(t)).length ? ass(vor(t)).some(e => ALKOHOL.test(e.name) && !KEINALK.test(e.name)) : null], ["mit Koffein am Nachmittag oder Abend", t => ass(vor(t)).length ? ass(vor(t)).some(e => e.meal >= 2 && KOFFEIN.test(e.name)) : null],
      ["mit Training", t => vor(t) >= (Object.keys(S.train).sort()[0] || "9") ? !!S.train[vor(t)] : null], ["mit einer Tauchfahrt", t => vor(t) >= (Object.keys(S.ruhe).sort()[0] || "9") ? S.ruhe[vor(t)] >= 110 : null]]) {
      const d = gruppen(l, schlief, war), e = gruppen(l, fit, war);
      if (d !== null && Math.abs(d) >= 20) aus.push(`Nach Tagen ${name} schläfst du ${lang(Math.abs(d))} ${d > 0 ? "länger" : "kürzer"}.`);
      else if (e !== null && Math.abs(e) >= .5) aus.push(`Nach Tagen ${name} bist du morgens ${e > 0 ? "fitter" : "müder"}.`);
    }
    return { aus: aus.slice(0, 6), n: genug.length };
  }
  function befund() {
    const { aus, n } = befunde();
    $("sl-befund").replaceChildren(...(aus.length ? [h("ul", {}, ...aus.map(x => h("li", {}, x))), h("p", { class: "klein" }, `Verglichen aus ${n} Nächten. Das zeigt, was bei dir zusammen auftritt, nicht was die Ursache ist.`)]
      : [h("p", {}, n < 8 ? `Trag acht Nächte ein, dann vergleicht die App deinen Schlaf mit Essen, Kaffee, Alkohol, Training und Ruhe.${n ? ` Bisher: ${n}.` : ""}` : "Bisher fällt nichts Besonderes auf. Je mehr Nächte und Mahlzeiten du einträgst, desto mehr lässt sich vergleichen.")]));
  }

  globalThis.Schlaf = { zeilen, satz, vorlesen, dauer, lang, beschreibe, setze, ergaenze, nacht, dialog, naechsteNacht, befunde, zeige: () => { if (!$("sl-verlauf").contains(document.activeElement)) zeigeSchlaf(); } };
  D.haken.push(zeigeSchlaf);
})();
