// Beleg-Scan: liest einen fotografierten oder gescannten Beleg direkt im Browser aus.
// Kostenlos und ohne Server: Texterkennung mit Tesseract.js (deutsche Sprachdaten),
// danach werden Betrag, Datum und Händler per Regeln aus dem Text gesucht.

const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.esm.min.js';
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

let workerVersprechen = null;
let fortschrittAktuell = null;

function texterkennung() {
  if (!workerVersprechen) {
    workerVersprechen = import(TESSERACT).then(m => (m.default || m).createWorker('deu', 1, {
      logger: x => { if (fortschrittAktuell) fortschrittAktuell(x); }
    })).catch(e => { workerVersprechen = null; throw e; });
  }
  return workerVersprechen;
}

// Liefert den Text eines Belegs (Bild oder PDF). fortschritt(text, anteil 0..1)
export async function belegText(datei, fortschritt) {
  const melde = fortschritt || (() => {});
  let leinwand;
  if (datei.type === 'application/pdf' || /\.pdf$/i.test(datei.name || '')) {
    melde('PDF wird gelesen …', 0);
    const pdf = await pdfLaden(datei);
    const text = await pdfTextLayer(pdf);
    if (text.replace(/\s/g, '').length > 40) return text; // digitale Rechnung: Text direkt vorhanden
    leinwand = await pdfSeiteAlsBild(pdf);
  } else {
    melde('Bild wird vorbereitet …', 0);
    leinwand = await bildLaden(datei);
  }
  vorbereiten(leinwand);
  fortschrittAktuell = x => {
    if (x.status === 'recognizing text') melde('Text wird erkannt …', x.progress || 0);
    else if (/load|initializ/.test(x.status || '')) melde('Texterkennung wird geladen (nur beim ersten Mal) …', 0);
  };
  try {
    const w = await texterkennung();
    const r = await w.recognize(leinwand);
    return r.data.text || '';
  } finally { fortschrittAktuell = null; }
}

async function pdfLaden(datei) {
  const pdfjs = await import(PDFJS);
  pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  return pdfjs.getDocument({ data: new Uint8Array(await datei.arrayBuffer()) }).promise;
}
async function pdfTextLayer(pdf) {
  let text = '';
  for (let i = 1; i <= Math.min(pdf.numPages, 3); i++) {
    const inhalt = await (await pdf.getPage(i)).getTextContent();
    // Textstücke nach Zeilen (y-Position) gruppieren
    const zeilen = new Map();
    inhalt.items.forEach(it => {
      if (!it.str || !it.str.trim()) return;
      const y = Math.round(it.transform[5] / 3) * 3;
      if (!zeilen.has(y)) zeilen.set(y, []);
      zeilen.get(y).push({ x: it.transform[4], s: it.str });
    });
    [...zeilen.keys()].sort((a, b) => b - a).forEach(y => {
      text += zeilen.get(y).sort((a, b) => a.x - b.x).map(t => t.s).join(' ') + '\n';
    });
  }
  return text;
}
async function pdfSeiteAlsBild(pdf) {
  const seite = await pdf.getPage(1);
  const v0 = seite.getViewport({ scale: 1 });
  const v = seite.getViewport({ scale: Math.min(3, 2200 / Math.max(v0.width, v0.height)) });
  const c = document.createElement('canvas');
  c.width = Math.round(v.width); c.height = Math.round(v.height);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await seite.render({ canvasContext: ctx, viewport: v }).promise;
  return c;
}
async function bildLaden(datei) {
  let bild;
  try { bild = await createImageBitmap(datei, { imageOrientation: 'from-image' }); }
  catch (e) {
    const url = URL.createObjectURL(datei);
    bild = await new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nein(new Error('Bild konnte nicht geöffnet werden')); i.src = url; });
  }
  const w = bild.width, h = bild.height;
  const f = Math.min(1, 2400 / Math.max(w, h)) * (Math.max(w, h) < 1200 ? 1.6 : 1);
  const c = document.createElement('canvas');
  c.width = Math.round(w * f); c.height = Math.round(h * f);
  c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
  return c;
}
// Graustufen und Kontrast anheben – hilft bei blassen Kassenbons
function vorbereiten(c) {
  const ctx = c.getContext('2d');
  const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) { const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; d[i] = g; hist[g]++; }
  const n = d.length / 4; let lo = 0, hi = 255, s = 0;
  while (lo < 255 && (s += hist[lo]) < n * 0.01) lo++;
  s = 0; while (hi > 0 && (s += hist[hi]) < n * 0.01) hi--;
  const spanne = Math.max(hi - lo, 40);
  for (let i = 0; i < d.length; i += 4) {
    const g = Math.max(0, Math.min(255, (d[i] - lo) * 255 / spanne));
    d[i] = d[i + 1] = d[i + 2] = g;
  }
  ctx.putImageData(img, 0, 0);
}

// ---------- Auswertung des erkannten Textes ----------

export function normal(s) {
  return String(s || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9+]+/g, ' ').trim();
}

const MONATSNAMEN = { jan: 1, jaen: 1, jann: 1, feb: 2, mar: 3, marz: 3, maer: 3, apr: 4, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dez: 12, dec: 12 };

function isoDatum(t, m, j) {
  if (j < 100) j += 2000;
  if (m < 1 || m > 12 || t < 1 || t > 31 || j < 2000 || j > 2099) return null;
  const d = new Date(Date.UTC(j, m - 1, t));
  if (d.getUTCDate() !== t) return null;
  return j + '-' + String(m).padStart(2, '0') + '-' + String(t).padStart(2, '0');
}
function tageZwischen(a, b) { return (Date.parse(b) - Date.parse(a)) / 86400000; }

export function datumFinden(zeilen, heute) {
  const kandidaten = [];
  zeilen.forEach((z, nr) => {
    let m;
    const re1 = /(?<!\d)(\d{1,2})\s?[.\/-]\s?(\d{1,2})(?:\s?[.\/-]\s?(20\d{2}|\d{2})|\s(20\d{2}))(?!\d)/g;
    while ((m = re1.exec(z))) { const d = isoDatum(+m[1], +m[2], +(m[3] || m[4])); if (d) kandidaten.push({ d, nr, z }); }
    const re2 = /(?<!\d)(20\d{2})-(\d{2})-(\d{2})(?!\d)/g;
    while ((m = re2.exec(z))) { const d = isoDatum(+m[3], +m[2], +m[1]); if (d) kandidaten.push({ d, nr, z }); }
    const re3 = /(?<!\d)(\d{1,2})\.?\s*([a-zäÄ]{3,9})\.?\s+(20\d{2})(?!\d)/gi;
    while ((m = re3.exec(z))) {
      const mn = normal(m[2]).replace(/\s/g, '');
      const k = Object.keys(MONATSNAMEN).sort((a, b) => b.length - a.length).find(k => mn.indexOf(k) === 0);
      if (k) { const d = isoDatum(+m[1], MONATSNAMEN[k], +m[3]); if (d) kandidaten.push({ d, nr, z }); }
    }
  });
  const plausibel = kandidaten.filter(k => { const t = tageZwischen(k.d, heute); return t >= -1 && t <= 400; });
  if (!plausibel.length) return null;
  const bevorzugt = plausibel.find(k => /(rechnungs|beleg|kauf)?datum|date/i.test(k.z) && !/f[äa]llig|liefer|leistung|zahlbar|bis/i.test(k.z));
  return (bevorzugt || plausibel.find(k => !/f[äa]llig|zahlbar bis/i.test(k.z)) || plausibel[0]).d;
}

// Beträge in einer Zeile (Datumsangaben und Uhrzeiten werden vorher entfernt)
function betraegeIn(z) {
  const ohne = z.replace(/(?<!\d)\d{1,2}\s?[.\/-]\s?\d{1,2}(?:\s?[.\/-]\s?(20\d{2}|\d{2})|\s20\d{2})(?!\d)/g, ' ')
    .replace(/(?<!\d)\d{1,2}:\d{2}(:\d{2})?/g, ' ');
  const out = []; let m;
  const re = /(-?)(?<![\d,.])(\d{1,3}(?:[.']\d{3})+|\d{1,6})\s?[,.]\s?(\d{2})(?![\d%])/g;
  while ((m = re.exec(ohne))) {
    const v = Number(m[2].replace(/[.']/g, '') + '.' + m[3]);
    if (v > 0 && v < 100000) out.push(m[1] ? -v : v);
  }
  return out;
}

const SUMME_STARK = /zu\s*zahlen|zahlbetrag|rechnungsbetrag|end\s*betrag|gesamt\s*betrag|gesamt\s*summe|bruttobetrag|summe|gesamt|total|betrag\s*(eur|€)|offener betrag/i;
const SUMME_SCHWACH = /\bbar\b|bankomat|karte|kartenzahlung|maestro|visa|mastercard|debit|kontaktlos|zahlung|\beur\b|€/i;
const NICHT_SUMME = /zwischen\s*summe|netto|mwst|ust\b|u\s?st|steuer|rabatt|ersparnis|gespart|gegeben|r[üu]ckgeld|retour|wechselgeld|pfand|bonus|punkte|\d+\s?%/i;

export function betragFinden(zeilen) {
  const kand = [];
  zeilen.forEach((z, i) => {
    if (NICHT_SUMME.test(z)) return;
    const stark = SUMME_STARK.test(z), schwach = !stark && SUMME_SCHWACH.test(z);
    if (!stark && !schwach) return;
    let b = betraegeIn(z).filter(v => v > 0);
    if (!b.length && stark && zeilen[i + 1] && !NICHT_SUMME.test(zeilen[i + 1])) b = betraegeIn(zeilen[i + 1]).filter(v => v > 0);
    if (b.length) kand.push({ v: b[b.length - 1], rang: stark ? 2 : 1 });
  });
  if (kand.length) {
    const besterRang = Math.max(...kand.map(k => k.rang));
    return Math.max(...kand.filter(k => k.rang === besterRang).map(k => k.v));
  }
  // Notlösung: größter Betrag auf dem Beleg (ohne Rückgeld/Gegeben-Zeilen)
  const alle = [];
  zeilen.forEach(z => { if (!/gegeben|r[üu]ckgeld|retour|wechselgeld/i.test(z)) alle.push(...betraegeIn(z).filter(v => v > 0)); });
  return alle.length ? Math.max(...alle) : null;
}

// Händler: zuerst unter den bisherigen Buchungstexten suchen, sonst die erste brauchbare Kopfzeile nehmen
export function haendlerFinden(zeilen, bekannte) {
  const nz = zeilen.map(normal);
  const kopf = ' ' + nz.filter(Boolean).slice(0, 8).join(' ') + ' ';
  const alles = ' ' + nz.join(' ') + ' ';
  let best = null;
  (bekannte || []).forEach(h => {
    const n = normal(h.text);
    if (n.length < 2 || !/[a-z]/.test(n)) return;
    const muster = ' ' + n + ' ';
    const imKopf = kopf.indexOf(muster) >= 0;
    if (!imKopf && (n.length <= 4 || alles.indexOf(muster) < 0)) return;
    const punkte = n.length * 2 + Math.log(1 + (h.anzahl || 1)) + (imKopf ? 6 : 0);
    if (!best || punkte > best.punkte) best = { text: h.text, punkte, bekannt: true };
  });
  if (best) return { text: best.text, bekannt: true };
  const unbrauchbar = /rechnung|kassenbon|beleg|quittung|willkommen|danke|filiale|tel|fax|www|http|@|uid|atu|str(asse|\.)|gasse|platz|weg\b|^\W*$/i;
  for (const z of zeilen.slice(0, 8)) {
    const t = z.replace(/[^A-Za-zÄÖÜäöüß0-9&+.\- ]/g, ' ').replace(/\s+/g, ' ').trim();
    const buchstaben = (t.match(/[A-Za-zÄÖÜäöüß]/g) || []).length;
    if (buchstaben < 3 || buchstaben < t.length * 0.6 || unbrauchbar.test(t) || /^\d{4}\s/.test(t)) continue;
    let name = t.replace(/\b(gmbh|ges\.?\s?m\.?\s?b\.?\s?h\.?|ag|kg|og|e\.?\s?u\.?|& ?co\.?)\b\.?/gi, '').replace(/\s+/g, ' ').trim();
    if (name.length < 3) continue;
    if (name === name.toUpperCase()) name = name.toLowerCase().replace(/(^|[\s\-])([a-zäöü])/g, (a, b, c) => b + c.toUpperCase());
    return { text: name.slice(0, 40), bekannt: false };
  }
  return null;
}

export function belegAuswerten(text, bekannteHaendler, heute) {
  const zeilen = String(text || '').split(/\r?\n/).map(z => z.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return {
    betrag: betragFinden(zeilen),
    datum: datumFinden(zeilen, heute),
    haendler: haendlerFinden(zeilen, bekannteHaendler)
  };
}
