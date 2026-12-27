// Belohnungsautomat, Wochenbericht und Tagebucharchiv
(() => {
  "use strict";
  const D = Dispo, { $, h, nf, zahl, TAGE, plus, datum, heute } = D;
  const lang = t => datum(t).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });

  // --- Belohnungen
  function automat() {
    const S = D.S(), n = D.muenzen();
    $("a-stand").replaceChildren(...String(n).padStart(4, "0").split("").map(c => h("i", {}, c)));
    $("a-stand").setAttribute("aria-label", `${n} Münzen`);
    $("a-liste").replaceChildren(...S.preise.map(x => h("div", { class: "ware" },
      h("span", {}, x.n, n < x.p ? h("small", {}, `noch ${nf.format(x.p - n)} Münzen`) : null),
      h("button", { type: "button", class: "leicht", "aria-label": `${x.n} aus dem Automaten nehmen`, onclick: () => { if (confirm(`„${x.n}“ aus dem Automaten nehmen?`)) { S.preise = S.preise.filter(y => y !== x); D.sichern(); automat(); } } }, "Entfernen"),
      h("button", { type: "button", class: "knopf", "aria-disabled": String(n < x.p), "aria-label": `${x.n} für ${x.p} Münzen einlösen`, onclick: () => {
        if (n < x.p) { Klang.ansager("arm"); $("a-status").textContent = `Dafür fehlen noch ${nf.format(x.p - n)} Münzen.`; return; }
        S.kauf.unshift({ id: D.id(), n: x.n, p: x.p, t: heute() }); Klang.ansager("kauf"); D.sichern(); automat();
        $("a-status").textContent = `Eingelöst: ${x.n}. Viel Spaß!`;
      } }, `${nf.format(x.p)} einlösen`))));
    if (!S.preise.length) $("a-liste").append(h("p", { class: "klein" }, "Der Automat ist leer. Leg unten eine eigene Belohnung hinein."));
    $("a-alt").hidden = !S.kauf.length;
    $("a-kauf").replaceChildren(...S.kauf.slice(0, 30).map(k => h("div", { class: "ware" },
      h("span", {}, k.n, h("small", {}, `${lang(k.t)}, ${nf.format(k.p)} Münzen`)),
      h("button", { type: "button", class: "leicht", "aria-label": `${k.n} zurückgeben`, onclick: () => { S.kauf = S.kauf.filter(y => y !== k); Klang.klack(); D.sichern(); automat(); $("a-status").textContent = `Zurückgegeben: ${k.n}.`; } }, "Zurückgeben"))));
  }
  $("muenzen").addEventListener("click", () => { Klang.ansager("auf"); $("a-status").textContent = ""; automat(); $("d-automat").showModal(); });
  $("d-automat").addEventListener("close", () => Klang.still());
  $("a-neu").addEventListener("click", () => {
    const n = $("a-name").value.trim(), p = zahl($("a-preis").value);
    if (!n || !(p >= 1 && p <= 1e5)) { $("a-status").textContent = "Gib einen Namen und eine Anzahl Münzen an."; return; }
    D.S().preise.push({ id: D.id(), n, p: Math.round(p) }); $("a-name").value = $("a-preis").value = "";
    Klang.klack(); D.sichern(); automat(); $("a-status").textContent = `Im Automaten: ${n}.`;
  });

  // --- Wochenbericht. Zeigt nur Tage bis heute, geplantes Essen zählt nicht mit
  let mo = null;
  function bericht() {
    const S = D.S(), tage = TAGE.map((_, i) => plus(mo, i)), da = t => t <= heute();
    const k = tage.map(t => da(t) ? D.summe(D.essen(t), true) : 0), w = tage.map(t => da(t) ? D.wasser(t) : 0);
    const plan = tage.map(t => S.plan.filter(p => D.giltAm(p, t))), fertig = tage.map((t, i) => plan[i].filter(p => S.done[t]?.[p.id]).length);
    const kurz = t => datum(t).toLocaleDateString("de-DE", { day: "numeric", month: "short" });
    $("db-titel").textContent = `${kurz(mo)} bis ${kurz(tage[6])}`;
    const liter = n => (n / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 });
    // Eine Größe je Diagramm, Wert steht direkt über der Säule, Strich markiert das Ziel
    const diagramm = (titel, werte, ziel, farbe, text, einheit) => {
      const max = Math.max(ziel || 0, ...werte) * 1.12 || 1;
      return h("section", { class: "diagramm", style: `--farbe:${farbe}` }, h("h3", {}, titel), h("p", { class: "klein" }, ziel ? `Der helle Strich ist dein Ziel: ${text(ziel)} ${einheit}` : "Ohne Tagesziel"),
        h("div", { class: "saeulen" }, ...tage.map((t, i) => {
          const b = h("button", { type: "button", "aria-label": `${lang(t)}: ${text(werte[i])} ${einheit}`, onclick: () => { $("d-bericht").close(); D.geh(t); } },
            h("span", {}, werte[i] ? text(werte[i]) : "–"),
            h("span", { class: "rohr" }, h("i", { style: `height:${werte[i] / max * 100}%` }), ziel ? h("b", { style: `bottom:${ziel / max * 100}%` }) : null),
            h("span", { class: "tagname" }, TAGE[i]));
          if (t === heute()) b.setAttribute("aria-current", "date");
          return b;
        })));
    };
    const mit = k.filter(x => x > 0), sum = a => a.reduce((x, y) => x + y, 0), faellig = sum(plan.map((p, i) => da(tage[i]) ? p.length : 0)), erl = sum(fertig.map((x, i) => da(tage[i]) ? x : 0)), nass = w.filter(x => x >= S.wgoal).length;
    const ei = tage.map(t => da(t) ? D.makro(D.essen(t).filter(e => e.eaten), "e") : 0).filter(x => x > 0), eiweiss = ei.length ? sum(ei) / ei.length : 0;
    const gew = tage.filter(t => S.gew[t]), sport = tage.filter(t => S.train[t]).length, saetze = sum(tage.flatMap(t => Object.values(S.train[t] || {}).map(l => l.length))), ruhe = sum(tage.map(t => S.ruhe[t] || 0));
    const kg = x => x.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), waage = gew.length ? gew.length > 1 ? `Gewicht von ${kg(S.gew[gew[0]])} auf ${kg(S.gew[gew[gew.length - 1]])} kg` : `Gewicht ${kg(S.gew[gew[0]])} kg` : "";
    const schlaf = tage.map(t => da(t) ? (Schlaf.dauer(S.schlaf[t] || {}) || 0) / 60 : 0), nacht = schlaf.filter(Boolean);
    $("b-inhalt").replaceChildren(
      diagramm("Kalorien", k, S.goal, "var(--rot)", x => nf.format(x), "kcal"),
      diagramm("Wasser", w, S.wgoal, "#2b9be6", liter, "l"),
      ...(schlaf.some(Boolean) ? [diagramm("Schlaf", schlaf, S.sziel / 60, "#3aa893", x => x.toLocaleString("de-DE", { maximumFractionDigits: 1 }), "Std.")] : []),
      h("ul", { class: "fazit" },
        h("li", {}, mit.length ? `Im Schnitt ${nf.format(sum(mit) / mit.length)} kcal an ${mit.length} ${mit.length === 1 ? "Tag" : "Tagen"} mit Einträgen` : "Noch kein Essen eingetragen"),
        eiweiss ? h("li", {}, `Im Schnitt ${nf.format(eiweiss)} g Eiweiß${S.pgoal ? `, dein Ziel sind ${nf.format(S.pgoal)} g` : ""}`) : null,
        nacht.length ? h("li", {}, `Im Schnitt ${Schlaf.lang(sum(nacht) / nacht.length * 60)} Schlaf in ${nacht.length} ${nacht.length === 1 ? "Nacht" : "Nächten"}`) : null,
        waage ? h("li", {}, waage) : null,
        sport ? h("li", {}, `${sport} ${sport === 1 ? "Training" : "Trainings"} mit ${saetze} Sätzen`) : null,
        ruhe ? h("li", {}, `${Math.max(1, Math.round(ruhe / 60))} Minuten Ruhe`) : null,
        h("li", {}, `Wasserziel an ${nass} von 7 Tagen erreicht`),
        h("li", {}, faellig ? `${erl} von ${faellig} Punkten im Ablauf erledigt` : "Im Ablauf stand nichts an")));
    $("b-nach").disabled = plus(mo, 7) > heute();
  }
  $("bericht").addEventListener("click", () => {
    Klang.klack(); mo = plus(D.tag(), -D.wtag(D.tag())); if (mo > heute()) mo = plus(heute(), -D.wtag(heute()));
    bericht(); $("d-bericht").showModal();
  });
  $("b-vor").addEventListener("click", () => { mo = plus(mo, -7); bericht(); });
  $("b-nach").addEventListener("click", () => { mo = plus(mo, 7); bericht(); });

  // --- Archiv: alle Notizen und Aufnahmen, neueste zuerst
  async function archiv() {
    if (!$("d-archiv").open) return;
    let ton = [];
    try { ton = await D.alleTon(); } catch {}
    const q = $("v-text").value.trim().toLowerCase(), S = D.S();
    const tage = [...new Set([...Object.keys(S.notes), ...ton.map(a => a.tag)])].sort().reverse();
    const aus = [];
    for (const t of tage) {
      const kopf = lang(t) + (t.slice(0, 4) === heute().slice(0, 4) ? "" : " " + t.slice(0, 4)), passt = x => !q || (x || "").toLowerCase().includes(q), ganz = passt(kopf);
      const n = S.notes[t] && (ganz || passt(S.notes[t])) ? S.notes[t] : null, l = ton.filter(a => a.tag === t && (ganz || passt(a.titel) || passt(a.text))).sort((a, b) => a.id < b.id ? -1 : 1);
      if (n || l.length) aus.push(h("section", {}, h("h3", {}, kopf, h("button", { type: "button", class: "leicht", "aria-label": `${kopf} öffnen`, onclick: () => { $("d-archiv").close(); D.geh(t); } }, "Öffnen")), n ? h("p", {}, n) : null, ...l.map(D.tonKarte)));
    }
    $("v-liste").replaceChildren(...(aus.length ? aus : [h("p", { class: "klein" }, tage.length ? "Dazu gibt es nichts im Tagebuch." : "Noch leer. Nimm etwas auf oder schreib eine Notiz, dann sammelt es sich hier.")]));
  }
  globalThis.Archiv = { zeige: archiv };
  $("archiv").addEventListener("click", () => { Klang.klack(); $("v-text").value = ""; $("d-archiv").showModal(); archiv(); });
  $("v-text").addEventListener("input", archiv);
  $("d-archiv").addEventListener("close", () => { D.tonStop(); document.activeElement?.blur?.(); globalThis.Dispo.tonNeu(); });
  // Enter im Suchfeld soll das Archiv nicht schließen
  for (const i of ["v-text", "a-name", "a-preis"]) $(i).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
})();
