// Station Körper: Gewicht mit Trend, Tagesziel, das sich an der Waage nachstellt, und Training
(() => {
  "use strict";
  const D = Dispo, { $, h, nf, zahl, zahlFeld, plus, datum, heute, melde } = D;
  const kurz = t => datum(t).toLocaleDateString("de-DE", { day: "numeric", month: "short" });
  const kg = (n, s = 1) => n.toLocaleString("de-DE", { minimumFractionDigits: s, maximumFractionDigits: s });
  const tageZwischen = (a, b) => Math.round((datum(b) - datum(a)) / 864e5);
  const reihe = () => Object.entries(D.S().gew).filter(([t]) => t <= heute()).sort((a, b) => a[0] < b[0] ? -1 : 1);
  // Geglätteter Verlauf: an jedem Tag eine Gerade durch die Nachbartage, nahe Tage zählen mehr.
  // Schwankungen durch Wasser und Salz fallen heraus, ohne dass der Trend hinterherhinkt
  function trend(l) {
    return l.map(([t]) => {
      let w = 0, x = 0, y = 0, xx = 0, xy = 0;
      for (const [u, n] of l) { const d = tageZwischen(t, u), g = Math.exp(-((d / 7) ** 2) / 2); w += g; x += g * d; y += g * n; xx += g * d * d; xy += g * d * n; }
      const q = w * xx - x * x; return [t, q > 1e-6 ? (y * xx - x * xy) / q : y / w];
    });
  }
  // Steigung in kg pro Tag über die letzten Tage, kleinste Quadrate
  function steigung(l) {
    const x = l.map(([t]) => tageZwischen(l[0][0], t)), y = l.map(p => p[1]), mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length;
    const n = x.reduce((s, v) => s + (v - mx) ** 2, 0);
    return n ? x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / n : 0;
  }
  // Grundumsatz nach Mifflin und St Jeor. Ohne Angabe gilt die Mitte zwischen beiden Formeln
  const grund = (k, gew) => 10 * gew + 6.25 * k.cm - 5 * (new Date().getFullYear() - k.jahr) + (k.sex === "m" ? 5 : k.sex === "w" ? -161 : -78);
  // Tatsächlicher Verbrauch: gegessene Kalorien minus das, was auf der Waage gelandet ist (7.700 kcal je kg)
  function gemessen() {
    const ab = plus(heute(), -28), l = reihe().filter(([t]) => t >= ab);
    if (l.length < 4 || tageZwischen(l[0][0], l[l.length - 1][0]) < 13) return null;
    const von = l[0][0], tage = [];
    for (let t = von; t < heute(); t = plus(t, 1)) { const k = D.summe(D.essen(t), true); if (k >= 800) tage.push(k); }
    if (tage.length < 10 || tage.length < tageZwischen(von, heute()) * .6) return null;
    const v = tage.reduce((a, b) => a + b, 0) / tage.length - steigung(l) * 7700;
    return v > 1200 && v < 6000 ? Math.round(v / 10) * 10 : null;
  }
  function rechne(k, gew) {
    const mess = gemessen(), verbrauch = mess || Math.round(grund(k, gew) * k.akt / 10) * 10;
    return { mess, verbrauch, kcal: Math.round(Math.max(grund(k, gew), verbrauch + k.rate * 1100) / 10) * 10, eiweiss: Math.round(gew * 1.8 / 5) * 5 };
  }

  // --- Waage
  let feldTag = null;
  function zeigeGewicht() {
    const S = D.S(), t = D.tag(), l = reihe(), zukunft = t > heute(), da = S.gew[t];
    if (feldTag !== t || document.activeElement !== $("g-kg")) {
      const letzt = l.filter(([x]) => x <= t).pop() || l[0];
      $("g-kg").value = da ? kg(da) : letzt ? kg(letzt[1]) : ""; feldTag = t;
    }
    $("g-ok").disabled = zukunft; $("g-ok").textContent = da ? "Gewicht ändern" : "Gewicht eintragen"; $("g-weg").hidden = !da;
    const tr = trend(l), lz = tr[tr.length - 1];
    if (zukunft) $("g-status").textContent = "Gewicht trägst du für heute oder vergangene Tage ein.";
    else if (!l.length) $("g-status").textContent = "Wieg dich am besten morgens vor dem Frühstück. Zwei bis drei Mal die Woche reicht.";
    else {
      const alt = tr.filter(([x]) => x <= plus(lz[0], -6)).pop(), woche = alt ? (lz[1] - alt[1]) / tageZwischen(alt[0], lz[0]) * 7 : null;
      $("g-status").textContent = woche === null ? "Ab einer Woche mit Einträgen siehst du hier dein Tempo." : `Trend ${kg(lz[1])} kg, ${Math.abs(woche) < .05 ? "gleichbleibend" : `${woche > 0 ? "+" : "−"}${kg(Math.abs(woche), 2)} kg pro Woche`}.`;
    }
    kurve(l, tr, S.korp?.zielkg);
  }
  const liesKg = () => { const n = zahl($("g-kg").value); return n >= 20 && n <= 400 ? Math.round(n * 10) / 10 : null; };
  const schieb = d => { const n = liesKg() ?? 70; $("g-kg").value = kg(n + d); Klang.klack(); };
  $("g-minus").addEventListener("click", () => schieb(-.1)); $("g-plus").addEventListener("click", () => schieb(.1));
  $("g-kg").addEventListener("focus", e => e.target.select());
  $("g-kg").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("g-ok").click(); } });
  $("g-ok").addEventListener("click", () => {
    const n = liesKg();
    if (n === null) { $("g-status").textContent = "Trag dein Gewicht als Zahl ein, zum Beispiel 71,5."; $("g-kg").focus(); return; }
    document.activeElement?.blur?.(); D.S().gew[D.tag()] = n; Klang.kasse(); D.sichern();
  });
  $("g-weg").addEventListener("click", () => { delete D.S().gew[D.tag()]; Klang.klack(); D.sichern(); });

  // Verlauf auf Millimeterpapier: Punkte sind Messungen, die Linie ist der Trend
  function kurve(l, tr, ziel) {
    const box = $("g-kurve");
    box.hidden = l.length < 2; if (box.hidden) return;
    const ab = plus(heute(), -83); let p = l.filter(([t]) => t >= ab), q = tr.filter(([t]) => t >= ab);
    if (p.length < 2) { p = l.slice(-2); q = tr.slice(-2); }
    const B = 340, H = 190, L = 34, R = 12, O = 14, U = 24, t0 = p[0][0], n = Math.max(6, tageZwischen(t0, heute()));
    const alle = [...p.map(x => x[1]), ...(ziel ? [ziel] : [])]; let lo = Math.min(...alle), hi = Math.max(...alle);
    if (hi - lo < 2) { const m = (hi + lo) / 2; lo = m - 1; hi = m + 1; }
    const sch = hi - lo > 12 ? 5 : hi - lo > 5 ? 2 : hi - lo > 2.4 ? 1 : .5; lo = Math.floor(lo / sch) * sch; hi = Math.ceil(hi / sch) * sch;
    const x = t => L + tageZwischen(t0, t) / n * (B - L - R), y = v => O + (hi - v) / (hi - lo) * (H - O - U), f = v => v.toFixed(1);
    let s = "";
    for (let v = lo; v <= hi + .01; v += sch) s += `<path class="gitter" d="M${L} ${f(y(v))}H${B - R}"/><text x="${L - 5}" y="${f(y(v) + 4)}" text-anchor="end">${kg(v, sch < 1 ? 1 : 0)}</text>`;
    if (ziel) s += `<path class="soll" d="M${L} ${f(y(ziel))}H${B - R}"/><text x="${B - R}" y="${f(y(ziel) - 5)}" text-anchor="end">Ziel ${kg(ziel, ziel % 1 ? 1 : 0)}</text>`;
    s += `<path class="linie" d="M${q.map(([t, v]) => `${f(x(t))} ${f(y(v))}`).join("L")}"/>` + p.map(([t, v]) => `<circle cx="${f(x(t))}" cy="${f(y(v))}" r="3"><title>${kurz(t)}: ${kg(v)} kg</title></circle>`).join("");
    s += `<text x="${L}" y="${H - 7}">${kurz(t0)}</text><text x="${B - R}" y="${H - 7}" text-anchor="end">heute</text>`;
    box.innerHTML = `<svg viewBox="0 0 ${B} ${H}" role="img" aria-label="Gewicht von ${kurz(t0)} bis heute, zuletzt ${kg(p[p.length - 1][1])} Kilogramm">${s}</svg><p>Punkte: gewogen. Linie: Trend.</p>`;
  }

  // --- Ziel
  function zeigeZiel() {
    const S = D.S(), k = S.korp, l = reihe(), box = $("ziel");
    $("ziel-knopf").textContent = k ? "Angaben ändern" : "Ziel berechnen";
    if (!k || !l.length) {
      box.replaceChildren(h("p", {}, "Willst du zunehmen? Mit ein paar Angaben rechnet die App aus, wie viele Kalorien und wie viel Eiweiß du am Tag brauchst. Nach zwei Wochen mit Waage und Essensliste stellt sie sich auf deinen echten Verbrauch ein."),
        ...(S.goal ? [h("p", {}, `Dein Tagesziel ist zurzeit ${nf.format(S.goal)} kcal.`)] : []));
      return;
    }
    const tr = trend(l), jetzt = tr[tr.length - 1][1], r = rechne(k, jetzt), z = D.ziele(), zeilen = [];
    zeilen.push(["Am Tag", S.goal ? `${nf.format(S.goal)} kcal` : "kein Ziel"]);
    if (S.pgoal) zeilen.push(["Eiweiß", `${nf.format(S.pgoal)} g`]);
    if (z.k) zeilen.push(["Kohlenhydrate", `${nf.format(z.k)} g`], ["Fett", `${nf.format(z.f)} g`]);
    zeilen.push([r.mess ? "Verbrauch laut Waage" : "Verbrauch geschätzt", `${nf.format(r.verbrauch)} kcal`]);
    zeilen.push(["Tempo", k.rate ? `${k.rate > 0 ? "+" : "−"}${kg(Math.abs(k.rate), 2)} kg pro Woche` : "Gewicht halten"]);
    if (k.zielkg && k.rate && (k.zielkg - jetzt) * k.rate > 0) {
      const w = Math.ceil((k.zielkg - jetzt) / k.rate);
      zeilen.push([`${kg(k.zielkg, k.zielkg % 1 ? 1 : 0)} kg etwa`, datum(plus(heute(), w * 7)).toLocaleDateString("de-DE", { month: "long", year: "numeric" })]);
    }
    const neu = r.mess && S.goal && Math.abs(r.kcal - S.goal) >= 80;
    box.replaceChildren(h("dl", {}, ...zeilen.map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b)))),
      ...(k.zielkg && k.rate && (k.zielkg - jetzt) * k.rate <= 0 ? [h("p", {}, "Dein Zielgewicht ist erreicht. Stell das Ziel jetzt auf Halten.")] : []),
      ...(neu ? [h("p", {}, `Deine Waage zeigt: Du verbrauchst etwa ${nf.format(r.verbrauch)} kcal am Tag. Für dein Tempo passen ${nf.format(r.kcal)} kcal besser.`),
        h("button", { type: "button", class: "tinte", onclick: () => { S.goal = r.kcal; S.pgoal = r.eiweiss; Klang.kasse(); D.sichern(); melde(`Neues Tagesziel: ${nf.format(r.kcal)} kcal.`); } }, "Ziel anpassen")]
        : r.mess ? [] : [h("p", {}, "Noch geschätzt. Trag zwei Wochen lang Essen und ab und zu dein Gewicht ein, dann rechnet die App mit deinem echten Verbrauch.")]));
  }
  function liesKorp() {
    const k = { cm: zahl($("k-cm").value), jahr: zahl($("k-jahr").value), akt: +$("k-akt").value, rate: +$("k-rate").value, sex: $("k-sex").value, zielkg: null }, gew = zahl($("k-kg").value), z = $("k-zielkg").value.trim(), alter = new Date().getFullYear() - k.jahr;
    if (z) k.zielkg = zahl(z);
    const ok = k.cm >= 120 && k.cm <= 230 && alter >= 14 && alter <= 100 && gew >= 30 && gew <= 300 && (!z || (k.zielkg >= 30 && k.zielkg <= 300));
    return { k, gew, ok };
  }
  function kVorschau() {
    const { k, gew, ok } = liesKorp(); $("k-ok").disabled = !ok;
    if (!ok) { $("k-aus").replaceChildren(h("p", {}, "Füll Größe, Geburtsjahr und Gewicht aus.")); return; }
    const r = rechne(k, gew);
    $("k-aus").replaceChildren(h("dl", { class: "werte" }, ...[["kcal am Tag", nf.format(r.kcal)], ["Eiweiß", `${r.eiweiss} g`], [r.mess ? "Verbrauch laut Waage" : "Verbrauch geschätzt", nf.format(r.verbrauch)]].map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b)))),
      h("p", { class: "klein" }, k.rate > 0 ? "Zum Zunehmen kommen auf deinen Verbrauch täglich " + nf.format(k.rate * 1100) + " kcal drauf. Das ist ein Richtwert." : "Das ist ein Richtwert."));
  }
  $("ziel-knopf").addEventListener("click", () => {
    const k = D.S().korp, l = reihe();
    $("k-cm").value = zahlFeld(k?.cm); $("k-jahr").value = zahlFeld(k?.jahr); $("k-kg").value = l.length ? kg(l[l.length - 1][1]) : ""; $("k-zielkg").value = zahlFeld(k?.zielkg);
    $("k-sex").value = k?.sex || ""; $("k-akt").value = String(k?.akt || 1.55); $("k-rate").value = String(k?.rate ?? .25);
    kVorschau(); $("d-ziel").showModal();
  });
  $("d-ziel").addEventListener("input", kVorschau);
  $("d-ziel").querySelector("form").addEventListener("submit", e => {
    const { k, gew, ok } = liesKorp(), S = D.S(); if (!ok) { e.preventDefault(); return; }
    const l = reihe(), r = rechne(k, gew);
    if (!l.length || l[l.length - 1][1] !== gew) S.gew[heute()] = Math.round(gew * 10) / 10;
    S.korp = k; S.goal = r.kcal; S.pgoal = r.eiweiss; feldTag = null; Klang.kasse(); D.sichern(); melde(`Tagesziel: ${nf.format(r.kcal)} kcal und ${r.eiweiss} g Eiweiß.`);
  });

  // --- Training
  const saetze = (t, id) => D.S().train[t]?.[id] || [];
  const vorher = (id, t) => Object.keys(D.S().train).filter(x => x < t && saetze(x, id).length).sort().pop();
  const text = l => l.map(([g, w]) => g ? `${zahlFeld(g)} kg × ${w}` : `${w} Mal`).join(", ");
  function zeigeTraining() {
    const S = D.S(), t = D.tag();
    $("u-liste").replaceChildren(...S.ueb.map(u => {
      const l = saetze(t, u.id), v = vorher(u.id, t);
      return h("button", { type: "button", class: "fund" + (l.length ? " fertig" : ""), onclick: () => uebung(u) },
        h("span", { class: "name" }, u.n, h("small", {}, l.length ? text(l) : v ? `Zuletzt ${kurz(v)}: ${text(saetze(v, u.id))}` : "Noch keine Sätze")),
        h("span", { class: "wert" }, l.length ? `${l.length} ${l.length === 1 ? "Satz" : "Sätze"}` : ""));
    }));
  }
  let uA = null, pause = null;
  function uebung(u) {
    uA = u; const t = D.tag(), v = vorher(u.id, t), l = v ? saetze(v, u.id) : [], best = Math.max(0, ...Object.values(D.S().train).flatMap(o => o[u.id] || []).map(s => s[0]));
    $("du-titel").textContent = u.n;
    const mehr = l.length > 1 && l.every(s => s[0] === l[0][0] && s[1] >= 10) && l[0][0];
    $("u-letzt").textContent = v ? `Letztes Mal am ${kurz(v)}: ${text(l)}.${best ? ` Bestwert ${zahlFeld(best)} kg.` : ""}${mehr ? ` Alle Sätze geschafft, nimm heute ${zahlFeld(l[0][0] + 2.5)} kg.` : ""}` : "Trag deinen ersten Satz ein. Ohne Gewicht lässt du das Feld leer.";
    $("u-kg").value = mehr ? zahlFeld(l[0][0] + 2.5) : l[0]?.[0] ? zahlFeld(l[0][0]) : ""; $("u-wdh").value = l[0] && !mehr ? l[0][1] : 8; $("u-pause").textContent = "";
    zeigeSaetze(); $("d-uebung").showModal();
  }
  function zeigeSaetze() {
    const t = D.tag();
    $("u-saetze").replaceChildren(...saetze(t, uA.id).map((s, i) => h("div", { class: "ware" }, h("span", {}, `Satz ${i + 1}: ${text([s])}`),
      h("button", { type: "button", class: "leicht", "aria-label": `Satz ${i + 1} löschen`, onclick: () => {
        const o = D.S().train[t]; o[uA.id].splice(i, 1); if (!o[uA.id].length) delete o[uA.id]; if (!Object.keys(o).length) delete D.S().train[t];
        D.sichern(); zeigeSaetze();
      } }, "Löschen"))));
  }
  $("u-satz").addEventListener("click", () => {
    const g = $("u-kg").value.trim() ? zahl($("u-kg").value) : 0, w = zahl($("u-wdh").value), t = D.tag();
    if (!(g >= 0 && g <= 1000) || !(w >= 1 && w <= 1000)) { $("u-pause").textContent = "Gib Gewicht und Wiederholungen als Zahl an."; return; }
    if (t > heute()) { $("u-pause").textContent = "Training trägst du für heute oder vergangene Tage ein."; return; }
    ((D.S().train[t] ||= {})[uA.id] ||= []).push([g, Math.round(w)]); Klang.lampe(); D.sichern(); zeigeSaetze();
    if (t !== heute()) return;
    clearInterval(pause); const ende = Date.now() + 90000;
    const tick = () => { const s = Math.ceil((ende - Date.now()) / 1000); if (s <= 0) { clearInterval(pause); $("u-pause").textContent = "Pause vorbei. Nächster Satz!"; Klang.gong(); } else $("u-pause").textContent = `Pause: noch ${s} Sekunden`; };
    tick(); pause = setInterval(tick, 500);
  });
  $("d-uebung").addEventListener("close", () => clearInterval(pause));
  for (const i of ["u-kg", "u-wdh"]) $(i).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("u-satz").click(); } });
  $("u-weg").addEventListener("click", () => {
    if (!confirm(`„${uA.n}“ mit allen Sätzen löschen?`)) return;
    const S = D.S(); S.ueb = S.ueb.filter(x => x.id !== uA.id);
    for (const [t, o] of Object.entries(S.train)) { delete o[uA.id]; if (!Object.keys(o).length) delete S.train[t]; }
    $("d-uebung").close(); D.sichern();
  });
  $("u-neu").addEventListener("click", () => D.frage("Neue Übung", "Wie heißt sie?", "", n => { D.S().ueb.push({ id: D.id(), n }); D.sichern(); }));

  D.haken.push(zeigeGewicht, zeigeZiel, zeigeTraining);
  globalThis.Koerper = { trend, gemessen, rechne, reihe };
})();
