// Liest aus erzähltem Text mehr als Essen: Schlaf, Gewicht, Befinden, Training und erledigte Punkte.
// Kennt keine Oberfläche, bekommt nur Text und gibt zurück, was darin steht.
(() => {
  "use strict";
  // --- Zahlen und Uhrzeiten, wie man sie ausspricht
  const EINER = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
  const WORT = new Map(EINER.map((w, i) => [w, i])); WORT.set("ein", 1).set("zwo", 2);
  ["zwanzig", "dreißig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig"].forEach((z, i) => { WORT.set(z, 20 + i * 10); ["ein", ...EINER.slice(2, 10)].forEach((e, k) => WORT.set(`${e}und${z}`, 21 + i * 10 + k)); });
  WORT.set("hundert", 100).set("einhundert", 100);
  const num = w => /^\d/.test(w) ? +w.replace(",", ".") : WORT.get(w.toLowerCase());
  const N = `(?:\\d{1,2}|${[...WORT.keys()].filter(w => WORT.get(w) < 60).sort((a, b) => b.length - a.length).join("|")})`;
  const ENDE = "(?![\\p{L}\\d])", VORN = "(?<![\\p{L}\\d,.:])";
  // Nach einer Uhrzeit ohne das Wort Uhr darf nichts Zählbares stehen: "um drei Eier" ist keine Zeit
  const KEINDING = "(?!\\s*(?:%|(?:Stunden?|Minuten?|Gramm|Kilo|kg|g|ml|Liter|Mal|mal|x|Sätze|Tage|Wochen|Scheiben?|Stück|Gläser|Glas|Tassen?|Teller|Portionen?|Wiederholungen)(?![\\p{L}])))";
  const FORMEN = [
    [`${VORN}(\\d{1,2})[:.](\\d\\d)(?:\\s*Uhr)?${ENDE}`, m => [+m[1], +m[2], +m[1] > 12 || m[1].length === 2 && m[1] < "10"]],
    [`${VORN}(${N})\\s*Uhr(?:\\s+(?:und\\s+)?(\\d\\d|fünf|zehn|fünfzehn|zwanzig|fünfundzwanzig|dreißig|fünfunddreißig|vierzig|fünfundvierzig|fünfzig|fünfundfünfzig)${ENDE}${KEINDING})?${ENDE}`, m => [num(m[1]), m[2] ? num(m[2]) : 0, num(m[1]) > 12 || num(m[1]) === 0]],
    [`${VORN}(?:(fünf|zehn|5|10)\\s+(?:Minuten\\s+)?(vor|nach)\\s+)?halb\\s+(${N})(?:\\s*Uhr)?${ENDE}`, m => [num(m[3]) - 1, 30 + (m[1] ? (m[2].toLowerCase() === "vor" ? -1 : 1) * num(m[1]) : 0), false]],
    [`${VORN}(viertel|fünf|zehn|zwanzig|5|10|20)\\s+(?:Minuten\\s+)?(vor|nach)\\s+(${N})(?:\\s*Uhr)?${ENDE}`, m => { const d = /viertel/i.test(m[1]) ? 15 : num(m[1]); return m[2].toLowerCase() === "vor" ? [num(m[3]) - 1, 60 - d, false] : [num(m[3]), d, false]; }],
    [`${VORN}dreiviertel\\s+(${N})(?:\\s*Uhr)?${ENDE}`, m => [num(m[1]) - 1, 45, false]],
    [`${VORN}Mitternacht${ENDE}`, () => [0, 0, true]],
    [`(?<=(?<!\\p{L})(?:um|gegen|bis|von|ab|seit|nach|vor|zirka|circa|ca\\.|etwa|ungefähr|so|schon|erst)\\s+)(${N})${ENDE}(?![.,]\\d)${KEINDING}`, m => [num(m[1]), 0, num(m[1]) > 12 || num(m[1]) === 0]]
  ].map(([r, f]) => [new RegExp(r, "giu"), f]);
  // Alle Uhrzeiten im Text: Minuten ab Mitternacht, fest heißt eindeutig im 24-Stunden-Takt
  function zeiten(text) {
    const aus = [];
    for (const [r, f] of FORMEN) for (const m of text.matchAll(r)) {
      if (aus.some(x => m.index < x.bis && m.index + m[0].length > x.von)) continue;
      let bis = m.index + m[0].length;
      // "um 8 Uhr 10 Nudeln": die Zahl gehört zum Essen, nicht zur Uhrzeit
      if (/Uhr\s.*\d\d$/i.test(m[0]) && /^\s+(?!Uhr|Ins|Im)[A-ZÄÖÜ]/.test(text.slice(bis))) { bis -= 3; m[2] = undefined; }
      let [s, min, fest] = f(m); if (s === undefined || s > 24 || min > 59) continue;
      const davor = /(kurz)\s+(vor|nach)\s+$/i.exec(text.slice(Math.max(0, m.index - 14), m.index)); if (davor) min += davor[2].toLowerCase() === "vor" ? -5 : 5;
      const um = text.slice(Math.max(0, m.index - 28), m.index + m[0].length + 14);
      aus.push({ von: m.index, bis, min: ((s * 60 + min) % 1440 + 1440) % 1440, fest, spaet: /\b(mittags|nachmittags?)\b/i.test(um), abends: /\babends?\b/i.test(um), frueh: /\b(früh|morgens)\b/i.test(um) });
    }
    return aus.sort((a, b) => a.von - b.von);
  }
  const hhmm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const minuten = s => +s.slice(0, 2) * 60 + +s.slice(3);

  // --- Schlaf
  const BETT = /\b(?:ins|in mein|in's) Bett\b|\bschlafen (?:gegangen|gelegt)\b|\bhin ?gelegt\b|\bin die (?:Koje|Kiste|Falle|Federn)\b|\bLicht aus(?:gemacht)?\b|\bim Bett\b/giu;
  const EIN = /\bein(?:geschlafen|gepennt|genickt)\b/giu;
  const WACH = /\baufgewacht\b|\bwach geworden\b|\bgeweckt (?:worden)?|\bwachgeworden\b|(?<!noch |lange )\bwach\b(?! geworden| gelegen| gewesen)/giu;
  const AUF = /\baufgestanden\b|\baus dem Bett (?:raus|gekommen|gequält|gekrochen|gefallen)\b|\braus aus (?:dem Bett|den Federn)\b/giu;
  const WORTE = [...WORT.keys(), ...[...WORT.keys()].filter(w => WORT.get(w) < 20).map(w => w + "einhalb"), "anderthalb"].sort((a, b) => b.length - a.length).join("|");
  const DAUER = `(?<![\\p{L}\\d,.])(\\d{1,2}(?:[.,]\\d)?|${WORTE})(?:\\s+(einhalb|1/2))?\\s*(?:Stunden?|Std\\.?|h)(?!\\p{L})(?:\\s+(?:und\\s+)?(\\d{1,2}|${WORTE})\\s*(?:Minuten|Min\\.?)(?!\\p{L}))?`;
  const DAUER_VOR = new RegExp(DAUER + "(?=[^.!?;]{0,40}(?<!\\p{L})(?:geschlafen|gepennt|Schlaf)(?!\\p{L}))", "iu"), DAUER_NACH = new RegExp("(?<!\\p{L})geschlafen(?!\\p{L})[^.!?;]{0,20}?" + DAUER, "iu");
  const KUENFTIG = /\b(?:will|möchte|muss|müsste|soll|sollte|werde|wollte|gehe|geh|plane|könnte)\b/iu;
  const NACHTS = /\b(?:nachts|zwischendurch|mitten in der Nacht|kurz (?:aufgewacht|wach)|mehrmals|ständig|immer wieder|zweimal|dreimal)\b/iu;
  // Der Teilsatz um eine Stelle, begrenzt von Satzzeichen
  const umher = (t, von, bis) => { const a = Math.max(...[".", "!", "?", ";", "\n", ","].map(z => t.lastIndexOf(z, von - 1))) + 1, e = [".", "!", "?", ";", "\n", ","].map(z => t.indexOf(z, bis)).filter(i => i >= 0); return t.slice(a, e.length ? Math.min(...e) : t.length); };
  function schlaf(text, jetzt) {
    const alleZ = zeiten(text), stellen = [], t = text;
    const suche = (r, art) => { for (const m of t.matchAll(r)) stellen.push({ art, von: m.index, bis: m.index + m[0].length }); };
    suche(BETT, "bett"); suche(EIN, "ein"); suche(WACH, "wach"); suche(AUF, "auf"); stellen.sort((a, b) => a.von - b.von);
    const satzEnde = (a, b) => /[.!?;\n](?!\d)/.test(t.slice(Math.min(a, b), Math.max(a, b)));
    // Jede Zeit gehört zur nächsten passenden Stelle. Meist steht sie davor: "um elf ins Bett"
    const paare = [];
    for (const s of stellen) {
      const satz = umher(t, s.von, s.bis);
      if (KUENFTIG.test(satz) && !/\bgegangen\b/.test(satz) || /\bnicht\b/.test(t.slice(Math.max(0, s.von - 12), s.von)) && s.art !== "ein") continue;
      if (s.art === "wach" && (NACHTS.test(satz) || /^wach$/i.test(t.slice(s.von, s.bis)) && !/\b(?:war|bin|wurde|seit)\b/i.test(satz))) continue;
      if (/^im Bett$/i.test(t.slice(s.von, s.bis)) && !/\b(?:war|lag|gelegen|gewesen)\b/i.test(satz)) continue;
      for (const z of alleZ) {
        const vor = z.bis <= s.von, abst = vor ? s.von - z.bis : z.von - s.bis; if (abst > 70 || abst < 0 || satzEnde(z.bis, s.von)) continue;
        const dazw = stellen.some(x => x !== s && (vor ? x.von >= z.bis && x.bis <= s.von : x.von >= s.bis && x.bis <= z.von));
        const komma = /,/.test(t.slice(Math.min(z.bis, s.bis), Math.max(z.von, s.von)));
        paare.push({ s, z, p: abst + (vor ? 0 : 14) + (dazw ? 60 : 0) + (komma ? 25 : 0) });
      }
    }
    paare.sort((a, b) => a.p - b.p);
    const hat = {}, weg = new Set();
    for (const { s, z } of paare) if (!weg.has(z) && !hat[s.art] && !weg.has(s)) { hat[s.art] = { z, s }; weg.add(z); weg.add(s); }
    // "von elf bis sieben geschlafen"
    if (!hat.bett && !hat.ein && !hat.wach && !hat.auf) for (const m of t.matchAll(/\b(?:geschlafen|gepennt|geratzt)\b/giu)) {
      const n = alleZ.filter(z => Math.abs(z.von - m.index) < 70 && !satzEnde(z.bis, m.index)), v = n.findIndex(z => /\bvon\s+(?:\S+\s+){0,2}$/i.test(t.slice(Math.max(0, z.von - 22), z.von)));
      if (v >= 0 && n[v + 1] && /\bbis\b/.test(t.slice(n[v].bis, n[v + 1].von))) { hat.ein = { z: n[v], s: null }; hat.wach = { z: n[v + 1], s: null }; break; }
      const b = n.find(z => /\bbis\s+(?:\S+\s+){0,2}$/i.test(t.slice(Math.max(0, z.von - 22), z.von))); if (b) { hat.wach = { z: b, s: null }; break; }
    }
    const abend = z => { let m = z.min; if (!z.fest && m < 720 && (m >= 7 * 60 || z.abends && m >= 4 * 60)) m += 720; else if (!z.fest && m >= 720 && m < 780) m -= 720; return m; };
    let bett = hat.bett && abend(hat.bett.z), ein = hat.ein && abend(hat.ein.z), wach = (hat.wach || hat.auf)?.z;
    // "Ich gehe jetzt schlafen": gilt für die kommende Nacht
    const gleich = jetzt && /\b(?:geh|gehe|lege?|hau) (?:ich )?(?:mich )?(?:jetzt|gleich|nun) (?:\S+ ){0,2}(?:schlafen|ins Bett|hin)\b|\bgute Nacht\b/iu.test(t) ? jetzt : null;
    const d = DAUER_VOR.exec(t) || DAUER_NACH.exec(t);
    let dauer = null;
    if (d) { const w = d[1].toLowerCase(), halb = /^(.+)einhalb$/.exec(w); let n = halb ? (WORT.get(halb[1]) ?? NaN) + .5 : w === "anderthalb" ? 1.5 : num(w); if (d[2]) n += .5; if (n >= 1 && n <= 16) dauer = Math.round(n * 60 + (d[3] ? num(d[3]) || 0 : 0)); }
    const o = {};
    const los = ein ?? bett;
    if (wach) {
      let m = wach.min;
      if (!wach.fest && m < 720) { if (wach.spaet && m < 6 * 60) m += 720; else if (los != null && m < 6 * 60) { const kurz = (m - los + 1440) % 1440, lang = (m + 720 - los + 1440) % 1440; if ((kurz < 150 || kurz > 15 * 60) && lang <= 14 * 60) m += 720; } }
      o.a = hhmm(m);
    }
    if (bett != null) { o.i = hhmm(bett); if (ein != null) { const l = (ein - bett + 1440) % 1440; if (l <= 240) o.l = l; } }
    else if (ein != null) { o.i = hhmm(ein); o.l = 0; }
    if (dauer && !(o.i && o.a)) { if (o.a) { o.i = hhmm(minuten(o.a) - dauer); o.l = 0; } else if (o.i) o.a = hhmm(minuten(o.i) + (o.l || 0) + dauer); else o.d = dauer; }
    if (o.i && o.a) { const n = (minuten(o.a) - minuten(o.i) - (o.l || 0) + 2880) % 1440; if (n < 30 || n > 16 * 60) return { gleich }; }
    // Gestern gilt nur, wenn es beim Aufwachen steht: "gestern um elf ins Bett" ist die Nacht auf heute
    const st = (hat.wach || hat.auf)?.s, satz = st ? umher(t, st.von, st.bis) : "";
    if (Object.keys(o).length) o.tage = /\bgestern\b/i.test(satz) && !/\bheute\b/i.test(satz) && !hat.bett && !hat.ein ? -1 : 0;
    return { ...(Object.keys(o).length ? { nacht: o } : {}), gleich };
  }

  // --- Wie erholt jemand ist, von 1 (kaputt) bis 5 (topfit)
  const STUFEN = [[5, "topfit|super|hervorragend|großartig|fantastisch|bestens|prima|wie ein (?:Stein|Baby|Murmeltier)|bombe|richtig gut|sehr gut|mega"], [1, "kaputt|gerädert|mies|beschissen|scheiße|furchtbar|katastrophal|erschlagen|völlig fertig|fix und fertig|total müde|hundemüde|sehr schlecht|richtig schlecht|platt|kaum"], [2, "müde|schlecht|schlapp|unruhig|nicht (?:so |besonders |wirklich )?(?:gut|fit|erholt|ausgeschlafen)|unausgeschlafen"], [3, "okay|ok|geht so|ganz gut|einigermaßen|mittelmäßig|so lala|in Ordnung"], [4, "gut|fit|erholt|ausgeschlafen|wach und munter"]].map(([n, r]) => [n, new RegExp(`(?<!\\p{L})(?:${r})(?!\\p{L})`, "iu")]);
  function erholt(text) {
    for (const s of text.split(/[.!?;\n,]+|\s+und\s+(?=(?:ich |bin |war |hab|fühl))/u)) {
      if (!/\bgeschlafen\b|\bfühle?\b.*\bmich\b|\bmich\b.*\bfühle?\b|\bbin (?:ich )?(?:heute |gerade |noch |echt |ziemlich |richtig |total |so |sehr |völlig |schon |wieder |einfach |immer noch )*(?:topfit|fit|müde|hundemüde|kaputt|gerädert|erholt|ausgeschlafen|unausgeschlafen|schlapp|platt|erschlagen|fix und fertig|völlig fertig)\b/iu.test(s)) continue;
      for (const [n, r] of STUFEN) if (r.test(s)) return n;
    }
    return null;
  }

  // --- Gewicht
  function gewicht(text) {
    const Z = "(\\d{2,3}(?:[.,]\\d{1,2})?|" + WORTE + ")(?:\\s*Komma\\s*(\\d{1,2}|" + WORTE + ")|\\s*Kilo\\s*(\\d{1,3})(?=\\D|$)|\\s+(einhalb))?";
    for (const r of [`\\b(?:wiege?|wog|gewogen|Gewicht|Waage)\\b[^.!?;]{0,40}?(?<![\\p{L}\\d,.])${Z}\\s*(?:Kilo|kg|Kilogramm|(?=[.,;!?\\s]|$))`, `(?<![\\p{L}\\d,.])${Z}\\s*(?:Kilo|kg|Kilogramm)[^.!?;]{0,24}\\b(?:gewogen|auf der Waage|wiege)\\b`]) for (const m of text.matchAll(new RegExp(r, "giu"))) {
      let n = num(m[1]); if (n === undefined || Number.isNaN(n)) continue;
      const k = m[2] ? num(m[2]) : m[3] ? +m[3] : null; if (k !== null && k !== undefined) n += k / 10 ** String(k).length; if (m[4]) n += .5;
      if (n >= 35 && n <= 250) return Math.round(n * 10) / 10;
    }
    return null;
  }

  // --- Training: "Bankdrücken drei Sätze mit zehn Wiederholungen, 60 Kilo"
  const WZ = `(\\d{1,3}|${[...WORT.keys()].sort((a, b) => b.length - a.length).join("|")})`;
  function training(text, uebungen) {
    const aus = [], klein = text.toLowerCase(), orte = [];
    for (const u of uebungen) { const i = klein.indexOf(u.n.toLowerCase()); if (i >= 0) orte.push({ u, i }); }
    orte.sort((a, b) => a.i - b.i);
    orte.forEach(({ u, i }, k) => {
      const ende = Math.min(orte[k + 1]?.i ?? text.length, i + 130), vor = Math.max(k ? orte[k - 1].i + orte[k - 1].u.n.length : 0, i - 60);
      for (const s of [text.slice(i, ende).split(/[.!?;\n](?!\d)/)[0], text.slice(vor, i).split(/[.!?;\n](?!\d)/).pop() + " " + u.n]) {
        const m = new RegExp(`(?<!\\p{L}|\\d)${WZ}\\s*(?:mal|x|×|Sätze?(?:\\s*(?:à|a|zu|mit|je|von))?(?:\\s+je)?)\\s*${WZ}(?!\\p{L}|\\d)(?!\\s*(?:Kilo|kg))`, "iu").exec(s), g = new RegExp(`(?<!\\p{L}|\\d)(\\d{1,3}(?:[.,]\\d)?|${[...WORT.keys()].sort((a, b) => b.length - a.length).join("|")})(?:\\s+(einhalb))?\\s*(?:Kilo|kg)(?!\\p{L})`, "iu").exec(s);
        if (!m) continue;
        const saetze = num(m[1]), wdh = num(m[2]); if (!(saetze >= 1 && saetze <= 12 && wdh >= 1 && wdh <= 200)) continue;
        aus.push({ u, saetze, wdh, kg: g ? num(g[1]) + (g[2] ? .5 : 0) : 0 }); break;
      }
    });
    return aus;
  }

  // --- Erledigte Punkte aus dem Ablauf: "Sport hab ich gemacht"
  const FUELLWORT = /^(?:minuten?|stunden?|gehen|machen|noch|nicht|eine[nrms]?|fürs?|mit|und|oder|beim?|zum|zur|der|die|das|den|dem|zehn|zwanzig|dreißig|fünf|trinken|essen|kurz|heute|morgen|abends?|morgens)$/i;
  const norm = w => w.toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss").replace(/(en|er|e|n|s)$/, "");
  function erledigt(text, punkte) {
    const teile = text.split(/[.!?;\n,](?!\d)|\s+(?:und|aber|dann|danach)\s+/).filter(s => /\b(?:gemacht|erledigt|geschafft|abgehakt|hinter mir|fertig|durch|gewesen|war (?:ich )?(?:heute )?(?:beim|bei|im|in))\b/i.test(s) && !/\b(?:nicht|nichts|kein\w*|noch|morgen|will|muss|soll\w*|später)\b/i.test(s)).map(s => new Set(s.split(/[^\p{L}]+/u).filter(Boolean).map(norm)));
    return punkte.filter(p => { const w = p.text.split(/[^\p{L}]+/u).filter(x => x.length > 3 && !FUELLWORT.test(x)).map(norm); return w.length && teile.some(t => w.every(x => t.has(x))); });
  }

  globalThis.Melder = { zeiten, schlaf, erholt, gewicht, training, erledigt, hhmm, minuten };
})();
