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

  const stamm = w => { if (w === "eier" || w === "eiern") return "ei"; const s = w.replace(/(en|er|e|n|s)$/, ""); return s.length > 2 ? s : w; };
  const worte = t => t.toLowerCase().normalize("NFC")
    .replace(/ä|ae/g, "a").replace(/ö|oe/g, "o").replace(/ü|ue/g, "u").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/).filter(Boolean).map(stamm);

  const merker = new WeakMap();
  const formen = f => {
    if (!merker.has(f)) merker.set(f, [f.n, ...(f.a || [])].map(worte));
    return merker.get(f);
  };

  // Wie viele Buchstaben falsch, zu viel oder zu wenig sind
  function abstand(a, b) {
    let z = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const n = [i]; for (let k = 1; k <= b.length; k++) n[k] = Math.min(z[k] + 1, n[k - 1] + 1, z[k - 1] + (a[i - 1] !== b[k - 1])); z = n; }
    return z[b.length];
  }
  const fast = (a, b) => { const max = a.length > 6 ? 2 : 1; return a[0] === b[0] && Math.abs(a.length - b.length) <= max && abstand(a, b) <= max; };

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
        else if (q.every(x => w.some(y => y.startsWith(x)))) p = (qs.length < 3 ? 20 : 40) - w.length - i;
        // Zusammensetzung: "Dinkelnudeln" endet auf "Nudeln"
        else if (w.length === 1 && w[0].length > 3 && q[q.length - 1].endsWith(w[0])) p = 25 + w[0].length;
        // "Eier" soll auch Rührei und Spiegelei zeigen
        else if (!i && q.length === 1 && w.some(x => x.length > q[0].length + 2 && x.endsWith(q[0])) && (q[0].length > 2 || f.n.toLowerCase().endsWith(q[0]))) p = 33;
        if (p) best = Math.max(best, p + haupt);
      });
      // Tippfehler: ein falscher Buchstabe, bei langen Wörtern zwei
      if (!best && q.length === 1 && q[0].length > 2 && formen(f).some(w => w.some(x => fast(q[0], x)))) best = 12;
      if (best) aus.push({ f, p: best });
    }
    aus.sort((a, b) => b.p - a.p);
    return aus.length && aus[0].p > 12 ? aus.filter(x => x.p > 12) : aus;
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

  // --- Gesprochener Text: findet in einer Erzählung, was wirklich gegessen wurde.
  // Gibt [{ f, g, mahl, tage }] zurück. mahl ist null ohne Hinweis, tage ist 0 für heute und -1 für gestern.
  const ISST = /\b(gegessen|getrunken|gefrühstückt|verputzt|verdrückt|gefuttert|gesnackt|gegönnt|genascht|reingehauen|reingezogen|aufgegessen|bestellt|gab|gabs|gibts|gibt|hatte|hatten|aß|aßen|trank|esse|trinke|frühstück|mittagessen|abendessen|abendbrot|snack|nachtisch|gemacht|gekocht|geholt|weggemacht|dazu|danach)\b/i;
  const WEITER = /^(und|dann|danach|dazu|außerdem|später|zum|zur|mittags|abends|nachmittags|morgens|vormittags|zwischendurch|noch|plus|als|ansonsten|sonst)\b/i;
  const NICHT = /\b(nicht|nichts|kein|keine|keinen|keiner|nie|ohne)\b/i;
  const DOCH = /\b(nicht|nichts)\s+(so\s+)?(viel|mehr|nur|anderes|besonderes|weiter)|\b(mehr|sonst|weiter|ansonsten|außer)\b.*\b(nicht|nichts)\b|\bnicht\s+schlecht/i;
  const WUNSCH = /\b(will|wollte|wollten|möchte|möchten|würde|hätte|könnte|sollte|soll|muss|werde|wird|plane|vielleicht|statt|anstatt|brauche|einkaufen|kaufen|lust auf|nächste|übermorgen)\b/i;
  const mahlzeit = t => /frühstück|\bmorgens\b|heute früh|heute morgen/i.test(t) ? 0 : /nachmittag|zwischendurch|snack|\bzum kaffee\b|vormittag|nachtisch/i.test(t) ? 3 : /mittag/i.test(t) ? 1 : /abend|\bnachts\b/i.test(t) ? 2 : null;
  // Wörter, die wie ein Lebensmittel aussehen, aber keins sind
  const KEINS = new Set(["küche", "küchen", "reise", "reisen", "ente gut", "salz", "saft und kraft", "wasser marsch"]);
  function fund(w, liste, klein) {
    const t = w.join(" ").replace(/[.:!?"„“]/g, "");
    if (KEINS.has(t.toLowerCase()) || (!klein && !w.some(x => /^[A-ZÄÖÜ]/.test(x)))) return null;
    if (EINHEIT[w[0].toLowerCase()] || zahl(w[0].toLowerCase()) !== null || FUELL.has(w[0].toLowerCase()) || FUELL.has(w[w.length - 1].toLowerCase())) return null;
    const q = worte(t).join(" "), l = suche(t, liste)[0];
    if (!l) return null;
    // Nur wenn der ganze Name passt, oder ein zusammengesetztes Wort auf ein Lebensmittel endet (Dinkelnudeln)
    const genau = formen(l.f).some(x => x.join(" ") === q), endet = w.length === 1 && t.length >= 7 && formen(l.f).some(x => x.length === 1 && x[0].length > 3 && q.endsWith(x[0]));
    if (!genau && !endet) return null;
    // Mehrzahl ohne Zahl: "mit Kartoffeln" sind mehr als eine
    const viele = l.f.u[0][0] === "Stück" && t !== l.f.n && worte(t).join() === worte(l.f.n).join() && /(n|e|er|s)$/.test(t);
    return { f: l.f, viele };
  }
  // Die Spracherkennung schreibt gern "Protein-Riegel", "Tellernudeln" oder "Bolonese". Das wird hier geradegezogen
  function glatt(text, liste) {
    const ganz = new Set(), wort = new Map();
    for (const f of liste) for (const n of [f.n, ...(f.a || [])]) { ganz.add(worte(n).join(" ")); for (const x of n.split(/[^\p{L}]+/u)) if (x) wort.set(worte(x)[0], x); }
    const kennt = t => ganz.has(worte(t).join(" ")), gross = t => t[0].toUpperCase() + t.slice(1);
    return text.replace(/(\p{L}{2,})-(\p{L}{2,})/gu, (m, a, b) => kennt(m) ? m : kennt(a + b.toLowerCase()) ? a + b.toLowerCase() : `${a} ${gross(b)}`)
      .replace(/\p{L}+/gu, w => {
        const s = worte(w)[0]; if (!s || wort.has(s)) return w;
        const e = /^(teller|schüssel|schale|glas|tassen?|becher|portion(?:en)?|scheiben?|stück|flaschen?|dosen?)(\p{L}{3,})$/iu.exec(w);
        if (e && kennt(e[2])) return `${e[1]} ${gross(e[2])}`;
        if (s.length < 7 || !/^\p{Lu}/u.test(w)) return w;
        const l = [...wort.keys()].filter(x => x.length > 6 && x[0] === s[0] && Math.abs(x.length - s.length) < 2 && abstand(s, x) === 1);
        return l.length === 1 ? gross(wort.get(l[0])) : w;
      });
  }
  function erzaehlt(gesagt, liste) {
    const text = glatt(gesagt, liste), aus = [], klein = text === text.toLowerCase();
    let offen = 0, mahl = null;
    const saetze = text.replace(/(\d),(\d)/g, "$1.$2").replace(/\b(um|gegen|ab|bis)\s+(kurz (vor|nach)\s+)?(halb |viertel (vor |nach )?)?[\wäöü]+([:.]\d+)?(\s*uhr(\s+\w+)?)?(?=\s)/gi, m => /uhr|halb|viertel|\d/i.test(m) ? "" : m).replace(/\b\d{1,2}([:.]\d\d)?\s*Uhr\b/gi, "")
      .split(/[!?;\n]+|\.(?=\s|$)/);
    for (const roh of saetze) {
      const satz = roh.trim(); if (!satz) continue;
      const m = mahlzeit(satz); if (m !== null) mahl = m;
      const gestern = /\bgestern\b/i.test(satz) ? -1 : /\bvorgestern\b/i.test(satz) ? null : 0;
      const spaeter = /(^|[^e]\s|^\s*)\bmorgen\b(?!\s+(gegessen|hab))/.test(satz) && !/heute morgen/i.test(satz);
      const isst = ISST.test(satz) || (offen > 0 && WEITER.test(satz)) || m !== null;
      const kontext = isst && !spaeter && gestern !== null;
      const imSatz = [];
      // Teilsätze einzeln prüfen: "Pizza wollte ich auch, hab ich aber nicht gegessen"
      let tm = mahl;
      for (const teil of satz.split(/,|\s+(?:aber|sondern|dafür|doch|jedoch|obwohl|weil)\s+|\s+(?:und|dann)\s+(?=(?:dann\s+)?(?:morgens|vormittags|mittags|nachmittags|abends|nachts|zum\s+(?:frühstück|mittag|abend|nachtisch)|am\s+(?:vormittag|mittag|nachmittag|abend)))/i)) {
        const eigen = mahlzeit(teil); if (eigen !== null) tm = eigen;
        const nein = NICHT.test(teil) && !DOCH.test(teil), w = teil.trim().split(/\s+/).filter(Boolean), hier = [];
        let von = 0;
        for (let i = 0; i < w.length; i++) for (let n = Math.min(5, w.length - i); n > 0; n--) {
          const x = fund(w.slice(i, i + n), liste, klein); if (!x) continue;
          // Menge steht direkt davor. Bis zu zwei Eigenschaftswörter dürfen dazwischen sein
          const vor = []; let fremd = 0;
          for (let k = i - 1; k >= von; k--) {
            const y = w[k].toLowerCase().replace(/[.:]$/, "");
            if (zahl(y) !== null || EINHEIT[y]) vor.unshift(y);
            else if (y === "von" || y === "voll" || y === "mit" && EINHEIT[(w[k - 1] || "").toLowerCase()]) continue;
            else if (/(e|en|er|es|em)$/.test(y) && !/^[A-ZÄÖÜ]/.test(w[k]) && fremd < 2 && !/^(habe|haben|gegessen|danach|dieser|meine|hatte)$/.test(y)) { fremd++; continue; }
            else break;
          }
          let menge = null, einh = null;
          for (const y of vor) { const z = zahl(y); if (z !== null) menge = y === "paar" ? (x.f.u[0][0] === "Stück" ? 3 : null) : menge === null || menge === 1 ? z : menge * z; else einh ||= EINHEIT[y]; }
          if (/^(bisschen|wenig|etwas)$/i.test(w[i - 1] || "")) menge = null;
          if (menge === null && !einh) { if (x.viele) menge = x.f.n === "Kartoffel" ? 3 : 2; else if (x.f.u[0][1] < 10) menge = Math.round(20 / x.f.u[0][1]); }
          const klang = w[i - 1] && /^kleine[rsnm]?$/i.test(w[i - 1]) ? .7 : w.slice(von, i).some(y => /^große[rsnm]?$/i.test(y)) ? 1.3 : 1;
          hier.push({ f: x.f, g: Math.max(1, Math.round(gramm(x.f, menge, einh) * (einh && einh[1] === 1 ? 1 : klang))), mahl: tm, tage: gestern, menge, einh: einh?.[0] || null });
          i += n - 1; von = i + 1; break;
        }
        if (nein) { if (!hier.length) imSatz.splice(0); continue; }
        if (!WUNSCH.test(teil)) imSatz.push(...hier);
        else hier.length = 0;
      }
      // "Shake mit 300 ml Milch und 50 g Haferflocken": dann zählen die Zutaten, nicht noch der Shake
      if (/shake|smoothie/i.test(satz) && imSatz.filter(x => x.einh && x.menge).length > 1) for (let k = imSatz.length; k--;) if (/^(Proteinshake|Smoothie)$/.test(imSatz[k].f.n)) imSatz.splice(k, 1);
      if (kontext) aus.push(...imSatz);
      offen = kontext ? 2 : offen - 1;
    }
    // Zweimal dasselbe in einer Mahlzeit ist meist nur eine Wiederholung beim Erzählen
    return aus.filter((x, i) => !aus.slice(0, i).some(y => y.f === x.f && y.mahl === x.mahl && y.tage === x.tage));
  }

  globalThis.Rechner = { suche, lies, gramm, erzaehlt };
})();
