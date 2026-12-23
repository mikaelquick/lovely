// All sound is synthesised, no files.
let C, master, rev, noiseBuf, windG, humG, humO, musicBus;
export function initAudio() {
  if (C) { C.resume(); return; }
  C = new (window.AudioContext || window.webkitAudioContext)(); master = C.createGain(); master.gain.value = .8; const cp = C.createDynamicsCompressor(); master.connect(cp).connect(C.destination);
  noiseBuf = C.createBuffer(1, C.sampleRate * 3, C.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = C.createBuffer(2, C.sampleRate * 4.5, C.sampleRate); for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3); }
  rev = C.createConvolver(); rev.buffer = ir; const rg = C.createGain(); rg.gain.value = .5; rev.connect(rg).connect(master);
  const w = src(true), f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = .7; windG = C.createGain(); windG.gain.value = 0; w.connect(f).connect(windG).connect(master); w.start(); const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = .09; lg.gain.value = 170; l.connect(lg).connect(f.frequency); l.start();
  humO = C.createOscillator(); humO.type = 'sawtooth'; humO.frequency.value = 52; const hf = C.createBiquadFilter(); hf.frequency.value = 170; humG = C.createGain(); humG.gain.value = 0; humO.connect(hf).connect(humG).connect(master); humO.start();
}
const src = loop => { const s = C.createBufferSource(); s.buffer = noiseBuf; s.loop = !!loop; return s; };
function burst(freq, q, dur, vol, type = 'bandpass', wet = 0, delay = 0) { if (!C) return; const t = C.currentTime + delay, s = src(), f = C.createBiquadFilter(), g = C.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(master); if (wet) { const w = C.createGain(); w.gain.value = wet; g.connect(w).connect(rev); } s.start(t, Math.random() * 2, dur + .05); }
function tone(freq, dur, vol, type = 'sine', wet = .3, delay = 0, bus) { if (!C) return; const t = C.currentTime + delay, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(bus || master); if (wet) { const w = C.createGain(); w.gain.value = wet; g.connect(w).connect(rev); } o.start(t); o.stop(t + dur + .05); }
export const sfx = {
  zone(z) { if (C) windG.gain.setTargetAtTime(z === 'out' ? .13 : z === 'stair' ? .02 : .012, C.currentTime, .4); },
  step(k) { if (k === 'snow') { burst(900 + Math.random() * 500, .8, .16, .22); burst(2600, 1, .09, .1, 'bandpass', 0, .05); } else if (k === 'stone') { burst(420, 1.5, .08, .3, 'bandpass', .5); burst(2200, 2, .03, .1, 'bandpass', .5); } else { burst(230, 1.5, .09, .35); tone(85, .08, .12, 'sine', 0); } },
  click() { burst(3400, 5, .04, .3, 'bandpass', .1); }, tick() { burst(5200, 9, .025, .12); },
  snap() { burst(3000, 2, .12, .5, 'bandpass', .3); tone(1900, .15, .1, 'triangle'); },
  unlock() { burst(1400, 4, .08, .6, 'bandpass', .3); burst(700, 3, .12, .6, 'bandpass', .3, .09); tone(880, .5, .07, 'sine', .6, .15); tone(1318, .8, .07, 'sine', .6, .27); },
  door() { burst(180, 1, .3, .4, 'lowpass', .4); burst(1200, 6, .05, .2, 'bandpass', .3); }, bell() { tone(988, 1.2, .16, 'sine', .3); tone(784, 1.6, .16, 'sine', .3, .45); },
  ding() { tone(1175, 1.4, .13, 'sine', .4); }, hum(v) { if (C) humG.gain.setTargetAtTime(v ? .22 : 0, C.currentTime, .25); },
  sniff(long) { if (!C) return; const t = C.currentTime, s = src(), f = C.createBiquadFilter(), g = C.createGain(), D = long ? 2.6 : .5; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(2300, t + D); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34, t + D * .75); g.gain.linearRampToValueAtTime(0, t + D); s.connect(f).connect(g).connect(master); g.connect(rev); s.start(t, 0, D); },
  boom() { if (!C) return; const t = C.currentTime, o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.6); g.gain.setValueAtTime(.8, t); g.gain.exponentialRampToValueAtTime(.001, t + 2.6); o.connect(g).connect(master); g.connect(rev); o.start(); o.stop(t + 2.7); },
  music() { // lush pad + bells, 46 s
    if (!C) return; musicBus = C.createGain(); musicBus.gain.value = .9; musicBus.connect(master); const bus = musicBus, n = m => 440 * 2 ** ((m - 69) / 12), t0 = C.currentTime;
    const ch = [[38, 54, 57, 61, 64], [35, 54, 57, 62, 66], [43, 55, 59, 62, 66], [45, 57, 59, 64, 69], [47, 54, 59, 62, 69], [43, 59, 62, 66, 71], [40, 55, 59, 66, 71], [45, 57, 62, 64, 73], [38, 57, 61, 66, 76]], L = 4.6;
    ch.forEach((c, i) => c.forEach((m, j) => { for (const dt of [-7, 6]) { const o = C.createOscillator(), f = C.createBiquadFilter(), g = C.createGain(), t = t0 + i * L, last = i === 8, D = last ? 9 : L + 1.4; o.type = j ? 'sawtooth' : 'triangle'; o.frequency.value = n(m); o.detune.value = dt; f.frequency.setValueAtTime(350 + i * 110, t); f.frequency.linearRampToValueAtTime(900 + i * 260, t + L * .7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(j ? .026 : .13, t + 1.3); g.gain.setValueAtTime(j ? .026 : .13, t + D - 2); g.gain.linearRampToValueAtTime(0, t + D); o.connect(f).connect(g).connect(bus); g.connect(rev); o.start(t); o.stop(t + D); } }));
    for (let i = 0; i < 8; i++) { const c = ch[i]; for (let k = 0; k < 8; k++) { const m = c[1 + [0, 2, 1, 3, 2, 3, 1, 2][k]] + 12 + (i > 3 && k % 2 ? 12 : 0); tone(n(m), 1.8, .03 + i * .004, 'sine', .7, i * L + k * L / 8, bus); } if (i > 2) tone(n(c[0] - 0), .5, .25, 'sine', .1, i * L, bus); }
  },
  stopMusic() { if (musicBus) { const b = musicBus; b.gain.setTargetAtTime(0, C.currentTime, .3); setTimeout(() => b.disconnect(), 2000); musicBus = null; } }
};
