// Strichcode mit der Kamera lesen und das Produkt bei Open Food Facts nachschlagen.
// Das Kamerabild wird nur auf dem Gerät ausgewertet, verschickt wird allein die Nummer.
(() => {
  "use strict";
  const { $, h, nf, zahl, gutZahl, gutWerte, werteTabelle, istMl, bekannt, uebernimm } = Dispo;
  const dlg = $("d-scan");
  let strom = null, lauf = 0, abruf = null, produkt = null, leser = null;

  // Der Leser ist rund 1 MB groß und wird erst beim ersten Scannen geladen
  const ladeLeser = () => leser ||= new Promise((ja, nein) => {
    const s = h("script", { src: "zxing.js" });
    s.onload = () => {
      ZXingWASM.prepareZXingModule({ overrides: { locateFile: d => d.endsWith(".wasm") ? "zxing_reader.wasm" : d }, fireImmediately: true }).then(ja, nein);
    };
    s.onerror = nein; document.head.append(s);
  }).catch(f => { leser = null; throw f; });

  // Prüfziffer nach GS1, gilt für EAN-8, UPC-A, EAN-13 und GTIN-14
  function gueltig(c) {
    if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
    const z = [...c].reverse().map(Number);
    return z.slice(1).reduce((s, n, i) => s + n * (i % 2 ? 1 : 3), z[0]) % 10 === 0;
  }
  // Strichcode oder QR-Code mit Produktnummer (GS1 Digital Link, …/01/04012345678901)
  function nummer(text) {
    let c = text.trim();
    const m = /\/01\/(\d{8,14})(?:[/?#]|$)/.exec(c);
    if (m) c = m[1];
    if (!gueltig(c)) return null;
    if (c.length === 14 && c[0] === "0") c = c.slice(1);
    return c.length === 12 ? "0" + c : c;
  }

  const status = t => { $("c-status").textContent = t; };
  function kameraAus() {
    lauf++; strom?.getTracks().forEach(t => t.stop()); strom = null; $("c-video").srcObject = null;
  }
  function ansicht(zeigtProdukt) {
    $("c-produkt").hidden = !zeigtProdukt; $("c-ok").hidden = !zeigtProdukt; $("c-neu").hidden = !zeigtProdukt;
    $("c-kamera").hidden = zeigtProdukt; $("c-hand").hidden = zeigtProdukt;
  }

  async function kameraAn() {
    kameraAus(); abruf?.abort(); produkt = null; ansicht(false); $("c-nummer").value = "";
    const mein = lauf; status("Kamera startet …");
    let s;
    try {
      s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    } catch (f) {
      if (mein !== lauf) return;
      $("c-kamera").hidden = true;
      status(f.name === "NotAllowedError" ? "Die Kamera ist gesperrt. Erlaube sie in den Einstellungen deines Geräts unter Apps, Safari, Kamera. Oder tipp die Nummer ein." : "Keine Kamera gefunden. Tipp die Nummer ein.");
      return;
    }
    if (mein !== lauf) { s.getTracks().forEach(t => t.stop()); return; }
    strom = s; const v = $("c-video"); v.srcObject = s;
    try { await v.play(); await ladeLeser(); }
    catch {
      if (mein === lauf) { kameraAus(); $("c-kamera").hidden = true; status("Der Scanner ließ sich nicht laden. Prüfe die Internetverbindung oder tipp die Nummer ein."); }
      return;
    }
    if (mein !== lauf) return;
    status("Halte den Strichcode in den Rahmen, etwa eine Handbreit entfernt.");
    const bild = document.createElement("canvas"), stift = bild.getContext("2d", { willReadFrequently: true });
    let letzter = null;
    while (mein === lauf) {
      if (v.videoWidth) {
        const m = Math.min(1, 1280 / v.videoWidth);
        bild.width = Math.round(v.videoWidth * m); bild.height = Math.round(v.videoHeight * m);
        stift.drawImage(v, 0, 0, bild.width, bild.height);
        let l = [];
        try { l = await ZXingWASM.readBarcodes(stift.getImageData(0, 0, bild.width, bild.height), { formats: ["EAN13", "EAN8", "UPCA", "UPCE", "ITF14", "QRCode", "DataMatrix"], tryHarder: true, maxNumberOfSymbols: 4 }); } catch {}
        if (mein !== lauf) return;
        const c = l.filter(x => x.isValid !== false).map(x => nummer(x.text)).find(Boolean);
        // Erst zwei gleiche Lesungen zählen, das schützt vor Lesefehlern
        if (c && c === letzter) { kameraAus(); navigator.vibrate?.(60); suche(c); return; }
        if (c) letzter = c;
        else if (l.length) status("Das ist kein Produktcode. Nimm den Strichcode mit der Nummer darunter.");
      }
      await new Promise(w => setTimeout(w, 120));
    }
  }

  async function suche(code) {
    kameraAus(); ansicht(false); $("c-kamera").hidden = true; $("c-hand").hidden = true;
    const da = bekannt(code);
    if (da) { zeige(da); return; }
    status(`Suche Produkt ${code} …`);
    abruf?.abort(); const ab = abruf = new AbortController(), uhr = setTimeout(() => ab.abort("zeit"), 20000);
    try {
      let a;
      for (let i = 0; i < 4; i++) {
        if (i) await new Promise(w => setTimeout(w, 1200 * i));
        ab.signal.throwIfAborted();
        a = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?` + new URLSearchParams({ lc: "de", fields: "product_name,product_name_de,brands,quantity,product_quantity,product_quantity_unit,serving_quantity,serving_quantity_unit,nutriscore_grade,nova_group,nutriments" }), { signal: ab.signal });
        if (a.ok || (a.status < 500 && a.status !== 429)) break;
      }
      if (!a.ok && a.status !== 404) throw new Error(a.status);
      const d = a.status === 404 ? {} : await a.json();
      if (ab.signal.aborted) return;
      zeige(lies(code, d.product), !d.product);
    } catch {
      if (ab.signal.aborted && ab.signal.reason !== "zeit") return;
      ansicht(false); $("c-kamera").hidden = true; $("c-neu").hidden = false; $("c-nummer").value = code;
      status(navigator.onLine ? "Open Food Facts antwortet gerade nicht. Tipp auf Suchen, um es noch mal zu versuchen." : "Du bist offline. Neue Produkte brauchen Internet, schon gescannte nicht.");
    } finally { clearTimeout(uhr); }
  }

  // Antwort von Open Food Facts in ein Lebensmittel der App übersetzen. k = null heißt: Kalorien fehlen
  function lies(code, p) {
    const n = p?.nutriments || {}, z = x => x === undefined || x === null || x === "" ? NaN : Number(x);
    const kj = z(n.energy_100g), kcal = Number.isNaN(z(n["energy-kcal_100g"])) ? kj / 4.184 : z(n["energy-kcal_100g"]);
    const name = String(p?.product_name_de || p?.product_name || "").trim(), marke = String(p?.brands || "").split(",")[0].trim();
    const ml = p?.product_quantity_unit === "ml" || p?.serving_quantity_unit === "ml" || /\d\s*(ml|cl|l)\b/i.test(p?.quantity || "");
    const por = z(p?.serving_quantity), pack = z(p?.product_quantity);
    const r = x => Math.round(z(x) * 100) / 100;
    return {
      n: (name && marke && !name.toLowerCase().includes(marke.toLowerCase()) ? `${name} (${marke})` : name || marke).slice(0, 80),
      k: gutZahl(kcal, 950) ? Math.round(kcal * 10) / 10 : null,
      u: [["Portion", por > 0 && por < 2000 ? por : 100]], a: [], ml, code,
      pack: pack > 0 && pack < 1e5 ? pack : undefined,
      w: gutWerte({ e: r(n.proteins_100g), k: r(n.carbohydrates_100g), z: r(n.sugars_100g), f: r(n.fat_100g), s: r(n.salt_100g) }),
      note: /^[a-e]$/.test(p?.nutriscore_grade) ? p.nutriscore_grade : undefined,
      nova: [1, 2, 3, 4].includes(p?.nova_group) ? p.nova_group : undefined,
      portion: por > 0 && por < 2000
    };
  }

  const NOVA = { 1: "kaum verarbeitet", 2: "Kochzutat", 3: "verarbeitet", 4: "stark verarbeitet" };
  function zeige(f, unbekannt) {
    produkt = f; ansicht(true);
    const fertig = f.n && f.k !== null, eh = istMl(f) ? "ml" : "g";
    status(unbekannt ? `Produkt ${f.code} ist noch nicht in der Datenbank. Trag die Werte von der Packung ein, die App merkt sie sich.`
      : fertig ? "" : "Hier fehlen Angaben. Ergänze sie von der Packung, die App merkt sie sich.");
    $("c-info").hidden = !fertig;
    $("c-info").replaceChildren(h("h3", {}, f.n), h("p", { class: "klein" }, `${nf.format(f.k ?? 0)} kcal pro 100 ${eh}`),
      h("div", { id: "c-werte" }),
      f.note || f.nova ? h("p", { class: "bewertung" }, f.note ? h("span", { class: `note note-${f.note}` }, f.note.toUpperCase()) : null, [f.note ? "Nutri-Score" : "", f.nova ? NOVA[f.nova] : ""].filter(Boolean).join(", ")) : "");
    $("c-selbst").hidden = !!fertig; $("c-name").value = f.n; $("c-kcal").value = f.k === null ? "" : String(f.k).replace(".", ",");
    $("c-einheit").textContent = eh;
    const p = f.u[0][1], mengen = [];
    if (f.portion || p !== 100) mengen.push(["Portion", p]);
    mengen.push(["100 " + eh, 100]);
    if (f.pack) { mengen.push(["Halbe Packung", f.pack / 2], ["Ganze Packung", f.pack]); }
    $("c-schnell").replaceChildren(...mengen.map(([t, g]) => h("button", { type: "button", onclick: () => { $("c-menge").value = String(Math.round(g * 10) / 10).replace(".", ","); rechne(); } }, t)));
    $("c-menge").value = String(p).replace(".", ",");
    rechne();
  }
  function werte() {
    const k = $("c-selbst").hidden ? produkt.k : zahl($("c-kcal").value), g = zahl($("c-menge").value), n = $("c-selbst").hidden ? produkt.n : $("c-name").value.trim();
    return { n, k, g, ok: !!n && gutZahl(k, 950) && g > 0 && g < 1e5 };
  }
  function rechne() {
    const w = werte();
    $("c-ok").disabled = !w.ok;
    $("c-summe").textContent = w.ok ? `${nf.format(w.g * w.k / 100)} kcal` : "";
    $("c-werte")?.replaceChildren(werteTabelle(produkt.w, w.g > 0 ? w.g : 0));
  }
  for (const i of ["c-menge", "c-kcal", "c-name"]) $(i).addEventListener("input", rechne);
  $("c-ok").addEventListener("click", () => {
    const w = werte();
    if (!w.ok) return;
    const { portion, ...f } = produkt;
    uebernimm({ ...f, n: w.n, k: w.k }, w.g); dlg.close();
  });

  const ausNummer = () => {
    const c = nummer($("c-nummer").value.replace(/\s/g, ""));
    if (c) suche(c); else status("Diese Nummer stimmt nicht. Es sind meist 13 oder 8 Ziffern, prüf sie noch mal.");
  };
  // Enter soll suchen oder übernehmen, nicht das Fenster schließen
  dlg.querySelector("form").addEventListener("submit", e => { e.preventDefault(); if ($("c-produkt").hidden) ausNummer(); else $("c-ok").click(); });
  $("c-neu").addEventListener("click", kameraAn);
  $("scan").addEventListener("click", () => { dlg.showModal(); kameraAn(); });
  dlg.addEventListener("close", () => { kameraAus(); abruf?.abort(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) kameraAus();
    else if (dlg.open && !$("c-kamera").hidden) kameraAn();
  });
})();
