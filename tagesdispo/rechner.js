// Macht aus "2 Brötchen mit Käse, 200 g Nudeln" eine Liste mit Gramm und Kalorien.
(() => {
  const ZAHL = { ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, halb: .5, halbe: .5, halber: .5, halben: .5, halbes: .5, anderthalb: 1.5, eineinhalb: 1.5, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, paar: 3 };
  // Einheit: [Name, Gramm]. Ohne Gramm zählt die normale Portion des Lebensmittels.
  const EINHEIT = {};
  const einheit = (name, g, ...worte) => worte.forEach(w => EINHEIT[w] = [name, g]);
  einheit("g", 1, "g", "gr", "gramm", "ml", "milliliter");
  einheit("kg", 1000, "kg", "kilo", "l", "liter");
  einheit("EL", 15, "el", "esslöffel", "löffel");
  einheit("TL", 5, "tl", "teelöffel");
  einheit("Tasse", 200, "tasse", "tassen");
  einheit("Glas", 200, "glas", "gläser");
  einheit("Becher", 200, "becher");
  einheit("Dose", 330, "dose", "dosen");
  einheit("Flasche", 500, "flasche", "flaschen");
  einheit("Teller", 350, "teller");
  einheit("Schüssel", 300, "schüssel", "schale");
  einheit("Handvoll", 30, "handvoll", "hand");
  einheit("Schuss", 30, "schuss");
  einheit("Scheibe", 0, "scheibe", "scheiben");
  einheit("Stück", 0, "stück", "stücke", "stk", "x", "mal");
  einheit("Portion", 0, "portion", "portionen");
  einheit("Kugel", 0, "kugel", "kugeln");
  einheit("Riegel", 0, "riegel");
  einheit("Tafel", 100, "tafel", "tafeln");
  einheit("Packung", 0, "packung", "packungen", "päckchen");
  einheit("Tüte", 0, "tüte", "tüten");
  einheit("Viertel", 0, "viertel");
  const FUELL = new Set("ich habe hab gegessen getrunken heute morgen mittag abend dann noch danach dazu etwas bisschen wenig mit und von vom der die das den dem zum zur allem so ca circa etwa ungefähr rund kleine kleiner kleines kleinen große großer großes großen".split(" "));

  const stamm = w => { const s = w.replace(/(en|er|e|n|s)$/, ""); return s.length > 2 ? s : w; };
  const worte = t => t.toLowerCase().normalize("NFC")
    .replace(/ä|ae/g, "a").replace(/ö|oe/g, "o").replace(/ü|ue/g, "u").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/).filter(Boolean).map(stamm);

  const merker = new WeakMap();
  const formen = f => {
    if (!merker.has(f)) merker.set(f, [f.n, ...(f.a || [])].map(worte));
    return merker.get(f);
  };

  // Treffer sortiert, beste zuerst. sicher = Name passt genau.
  function suche(text, liste) {
    const q = worte(text), qs = q.join(" ");
    if (!q.length) return [];
    const aus = [];
    for (const f of liste) {
      let best = 0;
      formen(f).forEach((w, i) => {
        const haupt = i ? 0 : 2, gleich = w.filter(x => q.includes(x)).length;
        let p = 0;
        if (w.join(" ") === qs) p = 100;
        else if (gleich === w.length) p = 60 + 5 * w.length + (q[q.length - 1] === w[w.length - 1] ? 5 : 0);
        else if (gleich === q.length) p = 55 - w.length;
        else if (q.every(x => w.some(y => y.startsWith(x)))) p = 40 - w.length - i;
        // Zusammensetzung: "Dinkelnudeln" endet auf "Nudeln"
        else if (w.length === 1 && w[0].length > 3 && q[q.length - 1].endsWith(w[0])) p = 25 + w[0].length;
        if (p) best = Math.max(best, p + haupt);
      });
      if (best) aus.push({ f, p: best });
    }
    return aus.sort((a, b) => b.p - a.p);
  }

  function zahl(w) {
    if (w in ZAHL) return ZAHL[w];
    if (w === "½") return .5;
    if (w === "¼") return .25;
    let m = /^(\d+)\/(\d+)$/.exec(w);
    if (m && +m[2]) return m[1] / m[2];
    return /^\d+(\.\d+)?$/.test(w) ? +w : null;
  }

  // Trennt Menge, Einheit und Name
  function zerlege(teil, mitBehalten) {
    let menge = null, einh = null; const name = [];
    const roh = teil.replace(/(\d)\s*([a-zäöü]+)/gi, "$1 $2").split(/\s+/).filter(Boolean);
    for (let i = 0; i < roh.length; i++) {
      const w = roh[i].toLowerCase().replace(/[.:!?]+$/, ""), z = zahl(w);
      if (z !== null) menge = menge === null || menge === 1 ? z : menge * z;
      else if (!einh && EINHEIT[w] && roh.length > 1) einh = EINHEIT[w];
      else if (!FUELL.has(w) || (mitBehalten && w === "mit")) name.push(roh[i].replace(/[.:!?]+$/, ""));
    }
    return { menge, einh, name: name.join(" ") };
  }

  const gramm = (f, menge, einh) => {
    const m = menge ?? 1;
    if (!einh) return m * (menge !== null && menge >= 20 ? 1 : f.u[0][1]); // "200 Nudeln" meint Gramm
    const eigen = f.u.find(x => x[0] === einh[0]);
    return m * (eigen ? eigen[1] : einh[1] || f.u[0][1]);
  };

  function lies(text, liste) {
    const teile = [];
    const grob = text.replace(/(\d),(\d)/g, "$1.$2").split(/[,;\n+&]|\s+(?:und|plus|sowie|dazu)\s+|\.\s+/i);
    for (const g of grob) {
      const z = zerlege(g);
      if (!z.name) continue;
      // "Nudeln mit Tomatensoße" gibt es als Ganzes, sonst bei "mit" trennen
      const ganz = suche(zerlege(g, true).name, liste)[0];
      if (!/\smit\s/i.test(g) || (ganz && ganz.p >= 100)) teile.push(g);
      else teile.push(...g.split(/\s+mit\s+/i));
    }
    return teile.map(t => {
      const z = zerlege(t, true);
      z.name = z.name.replace(/^mit\s+|\s+mit$/gi, "");
      if (!z.name || z.name.toLowerCase() === "mit") return null;
      const erst = suche(z.name, liste)[0], f = erst && erst.p >= 25 ? erst.f : null;
      return { seg: z.name.toLowerCase(), name: z.name, menge: z.menge, einh: z.einh, f, unsicher: !!f && erst.p < 60, g: f ? Math.round(gramm(f, z.menge, z.einh)) : null };
    }).filter(Boolean);
  }

  globalThis.Rechner = { suche, lies, gramm };
})();
