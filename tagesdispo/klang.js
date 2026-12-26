// Geräusche: kurze Schalter und Glocken werden berechnet, Maschinen, Meer und Stimmen liegen als Dateien im Ordner ton.
// Klingt nach alten Automaten und Tonbandgeräten, ist aber alles selbst gemacht.
(() => {
  "use strict";
  let ac = null, rausch = null;
  const an = () => {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state !== "running") ac.resume().catch(() => {});
    return ac;
  };
  const noise = c => {
    if (rausch?.sampleRate === c.sampleRate) return rausch;
    rausch = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = rausch.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return rausch;
  };
  const kette = (...k) => { k.reduce((a, b) => (a.connect(b), b)); return k[k.length - 1]; };
  const gain = (c, v) => { const g = c.createGain(); g.gain.value = v; return g; };
  const filter = (c, typ, f, q = .7, db = 0) => { const b = c.createBiquadFilter(); b.type = typ; b.frequency.value = f; b.Q.value = q; b.gain.value = db; return b; };
  // Tondateien: einmal laden, dann aus dem Speicher
  const lager = {};
  const datei = n => lager[n] ||= fetch(`ton/${n}.mp3`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => an().decodeAudioData(b)).then(b => (lager[n].da = b)).catch(e => { delete lager[n]; throw e; });
  // Spielt mehrere Dateien versetzt: [Name, Start in Sekunden, Lautstärke]. Ein neuer Auftritt beendet den vorigen
  let auftritt = null;
  function still() { if (!auftritt) return; const { c, g } = auftritt; auftritt = null; g.gain.setTargetAtTime(0, c.currentTime, .06); setTimeout(() => g.disconnect(), 400); }
  async function buehne(...l) {
    if (API.stumm) return;
    const c = an(); still(); const g = gain(c, .85), ich = auftritt = { c, g }; g.connect(c.destination);
    try { const b = await Promise.all(l.map(x => datei(x[0]))); if (auftritt !== ich) return; const t = c.currentTime + .02;
      b.forEach((x, i) => { const s = c.createBufferSource(); s.buffer = x; kette(s, gain(c, l[i][2] ?? 1), g); s.start(t + (l[i][1] || 0)); }); } catch {}
  }
  // Ton, der von f1 nach f2 gleitet und ausklingt
  function ton(c, ziel, t, f1, f2, dauer, laut, typ = "sine") {
    const o = c.createOscillator(), g = gain(c, 0); o.type = typ;
    o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dauer);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
    kette(o, g, ziel); o.start(t); o.stop(t + dauer + .02);
  }
  function zisch(c, ziel, t, f, q, dauer, laut) {
    const n = c.createBufferSource(), g = gain(c, 0); n.buffer = noise(c);
    g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
    kette(n, filter(c, "bandpass", f, q), g, ziel); n.start(t, Math.random()); n.stop(t + dauer + .02);
  }
  // Schwere Taste: dumpfer Schlag, Metallklick, Feder
  function klack(c, z, t, laut = 1) {
    ton(c, z, t, 150, 48, .13, .75 * laut); zisch(c, z, t, 2300, 1.2, .045, .9 * laut);
    zisch(c, z, t + .055, 3900, 4, .03, .5 * laut); ton(c, z, t + .06, 1250, 1180, .09, .05 * laut, "triangle");
  }

  // Altes Tonbandgerät: Taste, Motor läuft an, Bandrauschen und Knistern, dann die Stimme.
  // Gibt die Quelle der Stimme und den Zeitpunkt ihres Endes zurück.
  const VORLAUF = 1.5;
  function tonband(c, ziel, stimme, t, taste) {
    const aus = gain(c, .9); aus.connect(ziel);
    if (taste) { const b = c.createBufferSource(); b.buffer = taste; kette(b, gain(c, 1.1), aus); b.start(t); } else { klack(c, aus, t); klack(c, aus, t + .2, .55); }
    const los = t + VORLAUF, ende = los + stimme.duration + .25, alle = [];
    // Motor
    const m = c.createOscillator(), mg = gain(c, 0); m.type = "sawtooth";
    m.frequency.setValueAtTime(22, t + .25); m.frequency.exponentialRampToValueAtTime(100, t + 1.25);
    mg.gain.setValueAtTime(0, t + .25); mg.gain.linearRampToValueAtTime(.2, t + .7); mg.gain.linearRampToValueAtTime(.028, los + .3);
    mg.gain.setValueAtTime(.028, ende); mg.gain.linearRampToValueAtTime(0, ende + .35); m.frequency.setValueAtTime(100, ende); m.frequency.exponentialRampToValueAtTime(30, ende + .35);
    kette(m, filter(c, "lowpass", 520), mg, aus); m.start(t + .25); m.stop(ende + .4); alle.push(m);
    // Band wird auf Tempo gezogen: aufsteigendes Jaulen
    const j = c.createOscillator(), jg = gain(c, 0); j.type = "triangle";
    j.frequency.setValueAtTime(170, t + .4); j.frequency.exponentialRampToValueAtTime(1150, t + 1.3);
    jg.gain.setValueAtTime(0, t + .4); jg.gain.linearRampToValueAtTime(.055, t + .8); jg.gain.linearRampToValueAtTime(0, t + 1.4);
    kette(j, jg, aus); j.start(t + .4); j.stop(t + 1.45); alle.push(j);
    // Rauschen
    const r = c.createBufferSource(), rg = gain(c, 0); r.buffer = noise(c); r.loop = true;
    rg.gain.setValueAtTime(0, t + .3); rg.gain.linearRampToValueAtTime(.075, t + 1.1); rg.gain.linearRampToValueAtTime(.022, los + .5); rg.gain.setValueAtTime(.022, ende); rg.gain.linearRampToValueAtTime(0, ende + .3);
    kette(r, filter(c, "bandpass", 3000, .5), rg, aus); r.start(t + .3); r.stop(ende + .4); alle.push(r);
    // Knistern als eigener Puffer, damit auch lange Aufnahmen nur eine Quelle brauchen
    const kb = c.createBuffer(1, c.sampleRate * 5, c.sampleRate), kd = kb.getChannelData(0);
    for (let i = 0; i < 38; i++) { const p = Math.floor(Math.random() * (kd.length - 400)), l = .15 + Math.random() ** 3 * .85, n = 20 + Math.random() * 160; for (let k = 0; k < n; k++) kd[p + k] += (Math.random() * 2 - 1) * l * (1 - k / n); }
    const k = c.createBufferSource(), kg = gain(c, .16); k.buffer = kb; k.loop = true; kette(k, filter(c, "highpass", 900), kg, aus); k.start(t + .45); k.stop(ende + .1); alle.push(k);
    // Stimme durch einen kleinen alten Lautsprecher, anfangs noch zu langsam
    const s = c.createBufferSource(); s.buffer = stimme;
    s.playbackRate.setValueAtTime(.62, los); s.playbackRate.linearRampToValueAtTime(1, los + .4);
    const w = c.createOscillator(), wg = gain(c, .007); w.frequency.value = .9; kette(w, wg); wg.connect(s.playbackRate); w.start(los); w.stop(ende); alle.push(w);
    const wand = c.createWaveShaper(), kurve = new Float32Array(257); for (let i = 0; i < 257; i++) kurve[i] = Math.tanh((i / 128 - 1) * 2.2) / Math.tanh(2.2); wand.curve = kurve;
    const druck = c.createDynamicsCompressor(); druck.threshold.value = -26; druck.ratio.value = 5;
    kette(s, filter(c, "highpass", 300), filter(c, "lowpass", 3600), filter(c, "peaking", 1500, .9, 5), druck, wand, gain(c, .95), aus);
    s.start(los); alle.push(s);
    klack(c, aus, ende + .15, .8);
    return { ende: ende + .6, los, stopp: () => { alle.forEach(x => { try { x.stop(); } catch {} }); aus.gain.cancelScheduledValues(0); aus.disconnect(); } };
  }

  const API = globalThis.Klang = {
    stumm: false, tonband, VORLAUF,
    // Muss direkt aus einem Tipp aufgerufen werden, sonst gibt iOS den Ton nicht frei
    wecken: an,
    sitzung(typ) { try { if (navigator.audioSession) navigator.audioSession.type = typ; } catch {} },
    // Spielt eine Aufnahme. fertig wird am Ende gerufen, nicht nach stopp()
    async spiele(daten, fertig) {
      const c = an(); API.sitzung("playback");
      still(); const [b, taste] = await Promise.all([c.decodeAudioData(daten.slice(0)), API.stumm ? null : datei("band").catch(() => null)]);
      let l;
      if (API.stumm) {
        const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start();
        l = { ende: c.currentTime + b.duration, stopp: () => { try { s.stop(); } catch {} } };
      } else l = tonband(c, c.destination, b, c.currentTime + .03, taste);
      const uhr = setTimeout(() => { API.sitzung("auto"); fertig(); }, (l.ende - c.currentTime) * 1000);
      return { stopp() { clearTimeout(uhr); l.stopp(); if (!API.stumm) klack(c, c.destination, c.currentTime, .6); API.sitzung("auto"); } };
    }
  };
  const kurz = tu => () => { if (API.stumm) return; try { const c = an(), g = gain(c, .32); g.connect(c.destination); tu(c, g, c.currentTime + .01); } catch {} };
  Object.assign(API, {
    klack: kurz((c, g, t) => klack(c, g, t, .8)),
    lampe: kurz((c, g, t) => { zisch(c, g, t, 3200, 3, .03, .7); ton(c, g, t + .02, 880, 870, .3, .16); ton(c, g, t + .02, 1320, 1310, .22, .09); }),
    blubb: kurz((c, g, t) => { for (let i = 0; i < 5; i++) ton(c, g, t + i * .07 + Math.random() * .03, 210 + i * 45, 520 + i * 90, .085, .45); }),
    kasse: kurz((c, g, t) => { klack(c, g, t); for (const [f, d] of [[2093, .1], [2637, .1], [3136, .19]]) ton(c, g, t + d, f, f * .998, .7, .2); }),
    gong: () => buehne(["gong"]),
    schott: () => buehne(["schott", 0, .9]),
    wache: () => buehne(["wache"]),
    still
  });

  // Die beiden Automaten begrüßen einen einmal pro Sitzung mit Stimme, danach nur noch mit ihrer Melodie
  const gesagt = new Set(), einmal = n => !gesagt.has(n) && !!gesagt.add(n);
  Object.assign(API, {
    ansager(was) {
      if (was === "auf") return einmal("auf") ? buehne(["orgel", 0, .7], ["ansager-auf", .9]) : buehne(["orgel", 0, .7]);
      if (was === "kauf") return buehne(["automat"], ["ansager-kauf", 1.7]);
      return einmal("arm") ? buehne(["ansager-arm"]) : API.klack();
    },
    bandito(was) {
      if (was === "auf") return einmal("b-auf") ? buehne(["gitarre", 0, .8], ["bandito-auf", 1.1]) : buehne(["gitarre", 0, .8]);
      if (was === "dazu") return einmal("b-dazu") ? buehne(["automat", 0, .8], ["bandito-dazu", 1.6]) : buehne(["automat", 0, .8]);
      return buehne(["gitarre", 0, .8], ["bandito-ziel", .9]);
    }
  });

  // Meeresrauschen für die Ruhe. Die Datei wiederholt am Ende ihre erste Sekunde, so ist die Naht nicht zu hören
  let see = null;
  API.meer = async ein => {
    if (see) { const { g, s, c } = see; see = null; if (s) { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, .8); s.stop(c.currentTime + 4); } API.sitzung("auto"); }
    if (!ein || API.stumm) return;
    const c = an(), g = gain(c, 0), ich = see = { c, g }; API.sitzung("playback"); g.connect(c.destination);
    try {
      const b = await datei("meer"); if (see !== ich) return;
      const s = ich.s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .5; s.loopEnd = 22.5; s.connect(g); s.start(0, .5);
      g.gain.setTargetAtTime(.75, c.currentTime, 1.6);
    } catch {}
  };
  // Atem als Welle: steigt beim Einatmen, fällt beim Ausatmen
  API.atem = (ein, dauer) => {
    if (API.stumm) return;
    try {
      const c = an(), t = c.currentTime + .02, n = c.createBufferSource(), f = filter(c, "bandpass", ein ? 260 : 620, .8), g = gain(c, 0); n.buffer = noise(c); n.loop = true;
      f.frequency.setValueAtTime(ein ? 260 : 620, t); f.frequency.linearRampToValueAtTime(ein ? 620 : 220, t + dauer);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1, t + dauer * (ein ? .75 : .2)); g.gain.linearRampToValueAtTime(0, t + dauer);
      kette(n, f, g, c.destination); n.start(t, Math.random()); n.stop(t + dauer + .05);
    } catch {}
  };
})();
