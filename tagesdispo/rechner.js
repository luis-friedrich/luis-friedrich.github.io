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
        else if (!i && q.length === 1 && w.some(x => x.length > q[0].length + 2 && x.endsWith(q[0])) && (q[0].length > 2 || f.n.toLowerCase().endsWith(q[0]) && !/brei$/i.test(f.n))) p = 33;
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
  const mahlzeit = t => /§\d/.test(t) ? +/§(\d)/.exec(t)[1] : /frühstück|\bmorgens\b|heute früh|heute morgen/i.test(t) ? 0 : /nachmittag|zwischendurch|snack|\bzum kaffee\b|vormittag|nachtisch/i.test(t) ? 3 : /mittag/i.test(t) ? 1 : /abend|\bnachts\b/i.test(t) ? 2 : null;
  // Wörter, die wie ein Lebensmittel aussehen, aber keins sind
  const KEINS = new Set(["küche", "küchen", "reise", "reisen", "ente gut", "salz", "saft und kraft", "wasser marsch", "abendbrot", "mittagessen", "abendessen", "pausenbrot"]);
  // Ohne Zahl isst davon niemand nur ein Stück
  const MEHRERE = { Falafel: 5, Sushi: 8, "Chicken Nuggets": 6, Fischstäbchen: 5, Kirschtomaten: 6, Datteln: 4, Keks: 3, Reiswaffel: 2, Maiswaffel: 2, Taco: 2, Kartoffelpuffer: 3, Pflaume: 2, Aprikose: 2, Köfte: 4 };
  // Beginnt hier ein neuer Abschnitt? Beim Diktieren fehlen oft Punkt und Komma
  const ABSCHNITT = /\s+(?=(?:(?:und|dann|danach)\s+)*(?:zum (?:Frühstück|Mittag|Abend|Nachtisch|Kaffee)|als Snack|(?:heute|gestern)(?:\s+(?:früh|morgen|vormittag|mittag|nachmittag|abend))?|morgens|vormittags|mittags|nachmittags|abends|nachts|zwischendurch|§\d)(?![\p{L}]))/iu;
  const SCHLAF = /\b(?:ins Bett|im Bett|aufgewacht|aufgestanden|eingeschlafen|geschlafen|hingelegt|schlafen gegangen|wach geworden)\b/i;
  // Hauptwörter, die beim Erzählen vom Essen vorkommen, aber keins sind
  const KEINESSEN = new Set("frühstück mittag mittags abend abends nachmittag vormittag morgen nacht nachtisch snack dessert vorspeise hauptgang mittagessen abendessen abendbrot essen trinken hunger durst appetit uhr stunde stunden minute minuten zeit tag tage woche wochenende montag dienstag mittwoch donnerstag freitag samstag sonntag kilo gramm liter gewicht waage portion teller schüssel tasse glas flasche dose packung scheibe scheiben stück handvoll becher hälfte rest menge set arbeit dreh drehtag drehschluss drehort team crew pause catering kantine restaurant imbiss bäcker bäckerei supermarkt laden küche zuhause hause haus bett sport training gym schlaf kino film bahn auto weg fahrt heimweg hamburg oma opa mutter vater mama papa eltern freund freundin freunde freunden bruder schwester kollege kollegen leute familie art sorte bisschen kleinigkeit ding sachen sache ahnung lust spaß glück ende anfang moment mal bus zug flughafen park strand stadt markt weihnachtsmarkt geburtstag feier party besuch wetter kopf bauch magen gefühl kalorien eiweiß protein kcal meditation notiz tagebuch reste rezept pfanne ofen mikrowelle grill dehnen lesen termin".split(" "));
  const ESSEND = /(?<!\p{L})(gegessen|getrunken|gefrühstückt|verputzt|verdrückt|gefuttert|gesnackt|gegönnt|genascht|reingehauen|reingezogen|aufgegessen|aß|aßen|trank|gab|gabs|gab's|frühstück|mittagessen|abendessen|abendbrot|snack|nachtisch|zum mittag|zum abend)(?!\p{L})/iu;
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
      // "Spiegel Eier" sind Spiegeleier
      .replace(/(\p{Lu}\p{L}{2,}) (\p{Lu}\p{L}{2,})/gu, (m, a, b) => !kennt(m) && kennt(a + b.toLowerCase()) ? a + b.toLowerCase() : m)
      .replace(/\p{L}+/gu, w => {
        const s = worte(w)[0]; if (!s || wort.has(s)) return w;
        const e = /^(teller|schüssel|schale|glas|tassen?|becher|portion(?:en)?|scheiben?|stück|flaschen?|dosen?)(\p{L}{3,})$/iu.exec(w);
        if (e && kennt(e[2])) return `${e[1]} ${gross(e[2])}`;
        if (s.length < 7 || !/^\p{Lu}/u.test(w)) return w;
        const l = [...wort.keys()].filter(x => x.length > 6 && x[0] === s[0] && Math.abs(x.length - s.length) < 2 && abstand(s, x) === 1);
        return l.length === 1 ? gross(wort.get(l[0])) : w;
      });
  }
  // Uhrzeiten raus, dafür die passende Mahlzeit als Zeichen hinein: "um 13 Uhr" wird zu §1
  function ohneZeit(text) {
    let t = text;
    for (const z of (globalThis.Melder?.zeiten(text) || []).reverse()) {
      let m = z.min; if (!z.fest && (m < 300 || z.abends && m < 720)) m += 720;
      const vor = t.slice(0, z.von).replace(/(?:(?:^|\s)(?:um|gegen|ab|bis|von|seit|so|circa|ca\.|etwa|ungefähr|kurz|vor|nach|schon|erst))+\s*$/i, "");
      t = `${vor} §${m < 630 && m >= 240 ? 0 : m < 870 && m >= 630 ? 1 : m < 1050 && m >= 870 ? 3 : 2} ${t.slice(z.bis)}`;
    }
    return t;
  }
  function erzaehlt(gesagt, liste) {
    const text = glatt(gesagt, liste), aus = [], fremd = [], klein = text === text.toLowerCase();
    const drin = t => t.split(/,|\s+/).filter(Boolean).some((_, i, w) => { for (let n = Math.min(5, w.length - i); n > 0; n--) if (fund(w.slice(i, i + n), liste, klein)) return true; });
    let offen = 0, mahl = null;
    const saetze = ohneZeit(text.replace(/(\d),(\d)/g, "$1.$2")).split(/[!?;\n]+|\.(?=\s|$)/).flatMap(satz => {
      const l = satz.split(ABSCHNITT), z = []; let vorn = "";
      // Ein Abschnitt ohne Essen gehört zum Nachbarn: "Eier hatte ich / zum Frühstück"
      for (const x of l) {
        const da = drin(x), schlaf = SCHLAF.test(x);
        if (da || schlaf) { z.push({ t: `${vorn} ${x}`, da, schlaf }); vorn = ""; }
        else if (z.length && z[z.length - 1].da && !/^(?:(?:und|dann|danach)\s+)*(?:heute|gestern)\b.*\b(?:hatte|gab|hab|habe|war|bin)\b/i.test(x) && mahlzeit(z[z.length - 1].t) === null) z[z.length - 1].t += ` ${x}`;
        else vorn += ` ${x}`;
      }
      if (vorn.trim()) z.push({ t: vorn, da: false });
      const isst = ISST.test(satz); let g = /\bgestern\b/i.test(z[0]?.t) ? -1 : 0;
      return z.map(x => { if (/\bheute\b/i.test(x.t)) g = 0; else if (/\bvorgestern\b/i.test(x.t)) g = null; else if (/\bgestern\b/i.test(x.t)) g = -1; const hier = g; if (x.schlaf && !x.da) g = 0; return { roh: x.t, isst, gestern: hier }; });
    });
    for (const { roh, isst: satzIsst, gestern } of saetze) {
      const satz = roh.trim(); if (!satz) continue;
      const m = mahlzeit(satz); if (m !== null) mahl = m;
      const spaeter = /(^|[^e]\s|^\s*)\bmorgen\b(?!\s+(gegessen|hab))/.test(satz) && !/(?:heute|gestern) morgen/i.test(satz);
      const isst = satzIsst || ISST.test(satz) || (offen > 0 && WEITER.test(satz)) || m !== null;
      const kontext = isst && !spaeter && gestern !== null;
      const imSatz = [], imSatzFremd = [];
      // Teilsätze einzeln prüfen: "Pizza wollte ich auch, hab ich aber nicht gegessen"
      let tm = mahl;
      for (const teil of satz.split(/,|\s+(?:aber|sondern|dafür|doch|jedoch|obwohl|weil)\s+|\s+(?:und|dann)\s+(?=(?:dann\s+)?(?:morgens|vormittags|mittags|nachmittags|abends|nachts|zum\s+(?:frühstück|mittag|abend|nachtisch)|am\s+(?:vormittag|mittag|nachmittag|abend)|§))/i)) {
        const eigen = mahlzeit(teil); if (eigen !== null) tm = eigen;
        const nein = NICHT.test(teil) && !DOCH.test(teil), w = teil.trim().split(/\s+/).filter(x => x && !/^§\d$/.test(x)), hier = [], belegt = new Set();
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
          if (menge === null && !einh) { if (MEHRERE[x.f.n]) menge = MEHRERE[x.f.n]; else if (x.viele) menge = x.f.n === "Kartoffel" ? 3 : 2; else if (x.f.u[0][1] < 10) menge = Math.round(20 / x.f.u[0][1]); }
          const klang = w[i - 1] && /^kleine[rsnm]?$/i.test(w[i - 1]) ? .7 : w.slice(von, i).some(y => /^große[rsnm]?$/i.test(y)) ? 1.3 : 1;
          hier.push({ f: x.f, g: Math.max(1, Math.round(gramm(x.f, menge, einh) * (einh && einh[1] === 1 ? 1 : klang))), mahl: tm, tage: gestern, menge, einh: einh?.[0] || null });
          for (let k = i; k < i + n; k++) belegt.add(k);
          i += n - 1; von = i + 1; break;
        }
        // Was nach Essen klingt, aber nicht in der Liste steht, wird später nachgefragt
        const neu = [];
        if (!klein) for (let i = 0; i < w.length; i++) {
          if (belegt.has(i)) continue;
          const wort = w[i].replace(/[^\p{L}-]/gu, ""), vor = (w[i - 1] || "").toLowerCase();
          if (wort.length < 4 || !/^\p{Lu}/u.test(wort) || KEINESSEN.has(wort.toLowerCase()) || EINHEIT[wort.toLowerCase()] || zahl(wort.toLowerCase()) !== null) continue;
          if (!i && !/^(?:und|mit|dazu)$/i.test(w[1] || "") && w.length > 1 || /^(?:beim|bei|im|am|in|auf|vom|zum|zur|nach|für|aus|der|die|das|dem|dieser|mein|meine|meiner|meinem|meinen|unser|unsere|den|an|zu|um|von)$/.test(vor) || /^(?:ich|habe|hab|bin|war|dann|danach|heute|und|zum|als|es|gestern|eben|gerade|vorhin|mein|meine|der|die|das|frühstück|bankdrücken|kniebeugen?|kreuzheben|rudern|schulterdrücken|klimmzüge)$/i.test(wort)) continue;
          if (neu.length && neu[neu.length - 1].bis === i - 1) { neu[neu.length - 1].name += " " + wort; neu[neu.length - 1].bis = i; } else neu.push({ name: wort, bis: i });
        }
        if (nein) { if (!hier.length) { imSatz.splice(0); imSatzFremd.splice(0); } continue; }
        if (!WUNSCH.test(teil)) { imSatz.push(...hier); imSatzFremd.push(...neu.map(x => ({ name: x.name, mahl: tm, tage: gestern }))); }
        else hier.length = 0;
      }
      // "Shake mit 300 ml Milch und 50 g Haferflocken": dann zählen die Zutaten, nicht noch der Shake
      if (/shake|smoothie/i.test(satz) && imSatz.filter(x => x.einh && x.menge).length > 1) for (let k = imSatz.length; k--;) if (/^(Proteinshake|Smoothie)$/.test(imSatz[k].f.n)) imSatz.splice(k, 1);
      if (kontext) { aus.push(...imSatz); if (ESSEND.test(satz) && !SCHLAF.test(satz)) fremd.push(...imSatzFremd); }
      offen = kontext ? 2 : offen - 1;
    }
    // Zweimal dasselbe in einer Mahlzeit ist meist nur eine Wiederholung beim Erzählen
    const erg = aus.filter((x, i) => !aus.slice(0, i).some(y => y.f === x.f && y.mahl === x.mahl && y.tage === x.tage));
    erg.fremd = fremd.filter((x, i) => fremd.findIndex(y => y.name === x.name) === i).slice(0, 4);
    return erg;
  }

  globalThis.Rechner = { suche, lies, gramm, erzaehlt };
})();
