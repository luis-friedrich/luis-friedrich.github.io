// Station Ruhe: geführtes Atmen hinter dem Bullauge, stille Zeit und Videos zum Mitmachen
(() => {
  "use strict";
  const D = Dispo, { $, h, heute, plus } = D;
  // Phasen in Sekunden: [Wort, Dauer, Größe am Ende]
  const ARTEN = [
    ["ruhig", "Ruhig werden", [["Einatmen", 4, 1], ["Ausatmen", 6, 0]]],
    ["box", "Konzentrieren", [["Einatmen", 4, 1], ["Halten", 4, 1], ["Ausatmen", 4, 0], ["Halten", 4, 0]]],
    ["schlaf", "Einschlafen", [["Einatmen", 4, 1], ["Halten", 7, 1], ["Ausatmen", 8, 0]]],
    ["still", "Nur Stille", null]];
  const FILME = [
    ["Für den Anfang", [["Meditation für Anfänger", 10, "mGBUBBCafXI"], ["Achtsamkeit für jeden Tag", 10, "pmj8_Hwxs4w"], ["Im Sitzen oder Liegen", 10, "TFmn3bY4qnU"]]],
    ["Gegen Stress", [["Atemübung gegen Stress", 5, "G9kg7ASb9GM"], ["Wechselatmung für Balance", 5, "dEvukOvyoXE"], ["Tiefe Entspannung", 10, "HAesv8MFF60"]]],
    ["Zum Einschlafen", [["Bodyscan im Bett", null, "hQJG8y-76gQ"], ["Mit Phantasiereise", 20, "rPFRznzraao"], ["Body Scan für erholsamen Schlaf", null, "mNwbHHXcIZU"]]]];
  let art = "ruhig", minuten = 5, lauf = null;
  $("r-art").append(...D.wahlFelder("r-art", ARTEN.map(a => [a[0], a[1]]), art, v => { art = v; if (!lauf) bereit(); }));
  $("r-dauer").append(...D.wahlFelder("r-dauer", [[2, "2 Minuten"], [5, "5 Minuten"], [10, "10 Minuten"], [20, "20 Minuten"]], minuten, v => { minuten = v; if (!lauf) bereit(); }));

  const zeit = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  function bereit() {
    const p = ARTEN.find(a => a[0] === art)[2];
    $("r-wort").textContent = p ? p.map(x => x[1]).join(" – ") : "Stille";
    $("r-rest").textContent = p ? p.map(x => x[0].toLowerCase()).join(", ") : "nur das Meer und am Ende ein Gong";
    $("atem").style.transition = "none"; $("atem").style.transform = "";
  }
  let schirm = null;
  async function los() {
    const p = ARTEN.find(a => a[0] === art)[2], start = performance.now() + 3000, ende = minuten * 60, tag = heute();
    Klang.schott(); Klang.meer(true);
    try { schirm = await navigator.wakeLock?.request("screen"); } catch {}
    lauf = { sek: 0, tag }; $("r-los").textContent = "Auftauchen"; $("auge").classList.add("taucht");
    $("r-wort").textContent = "Mach es dir bequem"; $("r-rest").textContent = "";
    let nr = -1;
    const mein = lauf, tick = () => {
      if (lauf !== mein) return;
      const s = (performance.now() - start) / 1000;
      if (s >= ende) { stopp(true); return; }
      if (s >= 0) {
        lauf.sek = s; $("r-rest").textContent = `noch ${zeit(ende - s)}`;
        if (!p) $("r-wort").textContent = "";
        else {
          const runde = p.reduce((a, x) => a + x[1], 0); let r = s % runde, i = 0;
          while (r >= p[i][1]) { r -= p[i][1]; i++; }
          const n = Math.floor(s / runde) * p.length + i;
          if (n !== nr) {
            nr = n; $("r-wort").textContent = p[i][0];
            $("atem").style.transition = `transform ${p[i][1] - r}s cubic-bezier(.4, 0, .5, 1)`; $("atem").style.transform = `scale(${p[i][2] ? 1 : .42})`;
            if (p[i][0] !== "Halten") Klang.atem(p[i][0] === "Einatmen", p[i][1]);
          }
        }
      }
      setTimeout(tick, 100);
    };
    tick();
  }
  function stopp(fertig) {
    const l = lauf; lauf = null; if (!l) return;
    Klang.meer(false); schirm?.release?.().catch(() => {}); schirm = null;
    $("r-los").textContent = "Abtauchen"; $("auge").classList.remove("taucht");
    const s = fertig ? minuten * 60 : l.sek;
    if (s >= 30) { const S = D.S(); S.ruhe[l.tag] = Math.round((S.ruhe[l.tag] || 0) + s); D.sichern(); }
    bereit();
    if (fertig) { Klang.gong(); $("r-wort").textContent = "Aufgetaucht"; $("r-rest").textContent = `${minuten} Minuten geschafft`; }
  }
  $("r-los").addEventListener("click", () => { Klang.klack(); lauf ? stopp(false) : los(); });

  function zeigeStand() {
    const r = D.S().ruhe, h_ = heute(); let serie = 0;
    for (let i = r[h_] ? 0 : 1; r[plus(h_, -i)]; i++) serie++;
    const w = [...Array(7)].reduce((s, _, i) => s + (r[plus(h_, -i)] || 0), 0);
    $("r-stand").textContent = !w ? "Setz dich hin, schau auf das Licht und folge der Ansage." : `${Math.max(1, Math.round(w / 60))} Minuten in den letzten sieben Tagen${serie > 1 ? `, ${serie} Tage in Folge` : ""}.`;
  }

  // --- Videos
  function zeigeFilme() {
    const link = (n, sub, u) => h("a", { href: u, target: "_blank", rel: "noopener", class: "fund" }, h("span", { class: "name" }, n, sub ? h("small", {}, sub) : null), h("span", { class: "abspielen", "aria-hidden": "true" }));
    const eigene = D.S().filme;
    $("v-filme").replaceChildren(...FILME.flatMap(([titel, l]) => [h("h3", {}, titel), ...l.map(([n, m, id]) => link(n, m ? `${m} Minuten` : null, "https://www.youtube.com/watch?v=" + id))]),
      ...(eigene.length ? [h("h3", {}, "Deine Videos"), ...eigene.map(f => h("div", { class: "film" }, link(f.n, null, f.u), h("button", { type: "button", class: "leicht", "aria-label": `${f.n} entfernen`, onclick: () => { D.S().filme = eigene.filter(x => x !== f); D.sichern(); } }, "Entfernen")))] : []),
      h("a", { class: "knopf2", href: "https://www.youtube.com/results?search_query=" + encodeURIComponent("geführte Meditation deutsch"), target: "_blank", rel: "noopener" }, "Mehr auf YouTube suchen"));
  }
  $("v-ok").addEventListener("click", () => {
    const n = $("v-titel").value.trim(), u = $("v-link").value.trim();
    if (!n || !/^https:\/\/\S+\.\S+/.test(u)) { $("v-status").textContent = "Gib einen Titel und einen Link an, der mit https:// beginnt."; return; }
    D.S().filme.push({ n, u }); $("v-titel").value = $("v-link").value = ""; $("v-status").textContent = `Gemerkt: ${n}.`; Klang.klack(); D.sichern();
  });
  for (const i of ["v-titel", "v-link"]) $(i).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("v-ok").click(); } });

  // --- Bewegtes Wasser: Luftblasen im Fenster oben und Schwebteilchen hinter dem Bullauge
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)");
  function wasser(bild, anzahl, stil) {
    const c = bild.getContext("2d"); let l = [], b = 0, hh = 0, m = 1, an = false, sicht = true;
    const neu = unten => { const t = Math.random(); return { x: stil === "blasen" ? (Math.random() < .7 ? [.115, .14, .9, .945][Math.floor(Math.random() * 4)] * b + (Math.random() - .5) * 26 : Math.random() * b) : Math.random() * b, y: unten ? hh + 8 : Math.random() * hh, r: stil === "blasen" ? .8 + t * t * 3.6 : .5 + t * 1.6, v: stil === "blasen" ? 22 + t * 34 : 3 + t * 8, p: Math.random() * 6.3 }; };
    const mass = () => { const r = bild.getBoundingClientRect(); if (!r.width) return; m = Math.min(2, devicePixelRatio || 1); b = r.width; hh = r.height; bild.width = b * m; bild.height = hh * m; l = Array.from({ length: anzahl }, () => neu(false)); };
    let vor = 0;
    const male = t => {
      if (!sicht || document.hidden) { an = false; return; }
      const d = Math.min(.05, (t - vor) / 1000 || 0); vor = t; c.setTransform(m, 0, 0, m, 0, 0); c.clearRect(0, 0, b, hh);
      for (const x of l) {
        x.y -= x.v * d; x.p += d * 2; if (x.y < -8) Object.assign(x, neu(true));
        const px = x.x + Math.sin(x.p) * x.r * 1.4;
        c.beginPath(); c.arc(px, x.y, x.r, 0, 7);
        if (stil === "blasen") { c.fillStyle = "rgba(170,230,225,.13)"; c.fill(); c.strokeStyle = "rgba(200,245,240,.55)"; c.lineWidth = .7; c.stroke(); c.beginPath(); c.arc(px - x.r * .35, x.y - x.r * .35, x.r * .22, 0, 7); c.fillStyle = "rgba(255,255,255,.8)"; c.fill(); }
        else { c.fillStyle = `rgba(190,240,230,${.12 + .2 * Math.abs(Math.sin(x.p * .4))})`; c.fill(); }
      }
      if (!ruhig.matches) requestAnimationFrame(male); else an = false;
    };
    const go = () => { if (!b) mass(); if (!an && b) { an = true; requestAnimationFrame(male); } };
    new IntersectionObserver(e => { sicht = e[e.length - 1].isIntersecting; if (sicht) go(); }).observe(bild);
    new ResizeObserver(() => { mass(); go(); }).observe(bild);
    document.addEventListener("visibilitychange", go);
  }
  wasser($("blasen"), 46, "blasen"); wasser($("tiefe-bild"), 60, "staub");

  bereit(); D.haken.push(zeigeStand, zeigeFilme);
})();
