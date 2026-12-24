// The same shuffle as in the app (Shuffle.kt and Referee.start). No library, no network.
"use strict";
function sha256(text) {
  const K = [], H = [];
  let n = 2;
  const part = x => ((x - Math.floor(x)) * 4294967296) | 0;
  while (K.length < 64) {
    let prime = true;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
    if (prime) { if (H.length < 8) H.push(part(Math.sqrt(n))); K.push(part(Math.cbrt(n))); }
    n++;
  }
  const input = new TextEncoder().encode(text);
  const m = new Uint8Array((((input.length + 8) >> 6) + 1) << 6);
  m.set(input); m[input.length] = 128;
  const view = new DataView(m.buffer);
  view.setUint32(m.length - 4, input.length * 8);
  const r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let at = 0; at < m.length; at += 64) {
    const w = [];
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = view.getInt32(at + i * 4);
      else {
        const a = w[i - 15], b = w[i - 2];
        w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(b, 17) ^ r(b, 19) ^ (b >>> 10))) | 0;
      }
    }
    const s = H.slice();
    for (let i = 0; i < 64; i++) {
      const t1 = (s[7] + (r(s[4], 6) ^ r(s[4], 11) ^ r(s[4], 25)) + ((s[4] & s[5]) ^ (~s[4] & s[6])) + K[i] + w[i]) | 0;
      const t2 = ((r(s[0], 2) ^ r(s[0], 13) ^ r(s[0], 22)) + ((s[0] & s[1]) ^ (s[0] & s[2]) ^ (s[1] & s[2]))) | 0;
      s.pop(); s.unshift((t1 + t2) | 0); s[4] = (s[4] + t1) | 0;
    }
    for (let i = 0; i < 8; i++) H[i] = (H[i] + s[i]) | 0;
  }
  const out = new Uint8Array(32), o = new DataView(out.buffer);
  H.forEach((h, i) => o.setInt32(i * 4, h));
  return out;
}
function numbers(name) {
  let block = 0, at = 32, bytes;
  return n => {
    const limit = Math.floor(4294967296 / n) * n;
    for (;;) {
      if (at === 32) { bytes = sha256(name + ":" + block++); at = 0; }
      const w = new DataView(bytes.buffer).getUint32(at); at += 4;
      if (w < limit) return w % n;
    }
  };
}
function seal(key) {
  return [...sha256("seal:" + key)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 12).toUpperCase().match(/..../g).join("-");
}
const rank = c => (c >= 104 ? 14 : (c % 13) + 1);
function deal(key, goal, jokers) {
  const cards = Array.from({ length: jokers ? 108 : 104 }, (_, i) => i), below = numbers(key + ":0");
  for (let i = cards.length - 1; i > 0; i--) { const j = below(i + 1); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  const take = n => Array.from({ length: n }, () => cards.pop());
  const goals = [take(goal), take(goal)];
  const a = rank(goals[0][goal - 1]), b = rank(goals[1][goal - 1]);
  const starter = a > b ? 0 : b > a ? 1 : numbers(key + ":coin")(2);
  const hands = [take(5), take(5)];
  return { goals, hands, starter, stock: cards };
}
if (typeof document !== "undefined") {
  const $ = id => document.getElementById(id);
  const row = cards => {
    const ul = document.createElement("ul"); ul.className = "cards";
    for (const c of cards) {
      const li = document.createElement("li"), s = Math.floor(c / 13) % 4, k = rank(c);
      if (k < 14 && s % 2) li.className = "red";
      li.textContent = k === 14 ? "\u2605" : ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"][k - 1];
      const span = document.createElement("span"); span.textContent = k === 14 ? "joker" : ["\u2660", "\u2665", "\u2663", "\u2666"][s] + "\uFE0E";
      if (k === 14) span.style.fontSize = "13px";
      li.append(span); ul.append(li);
    }
    return ul;
  };
  const say = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
  const show = () => {
    const key = $("key").value.trim().toUpperCase(), out = $("out"); out.textContent = "";
    if (!/^([0-9A-F]{4}-){3}[0-9A-F]{4}$/.test(key)) { out.append(say("p", "A key has four groups of four, such as 0A1B-2C3D-4E5F-6071.")); return; }
    const d = deal(key, +$("goal").value, $("jokers").checked);
    out.append(say("h2", "Seal"), say("code", seal(key)));
    ["You, or the first player", "The rogue, or the second player"].forEach((who, i) => {
      out.append(say("h2", who + (d.starter === i ? " (starts)" : "")), say("b", "Goal pile, top card first"), row([...d.goals[i]].reverse()), say("b", "First hand"), row(d.hands[i]));
    });
  };
  $("f").addEventListener("submit", e => { e.preventDefault(); show(); });
  const given = decodeURIComponent(location.hash.slice(1));
  if (given) { // key/goal/jokers, as the app opens this page
    const [key, goal, jokers] = given.split("/");
    $("key").value = key; if (["13", "20", "25", "30"].includes(goal)) $("goal").value = goal; $("jokers").checked = jokers === "1"; show();
  }
}
if (typeof module !== "undefined") module.exports = { sha256, seal, deal };
