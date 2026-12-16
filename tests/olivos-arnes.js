// Arnés: abre olivos.html con Firebase simulado (sin red, sin datos reales).
const { chromium } = require('playwright');
const path = require('path');
const SP = __dirname;
const HOY = new Date();
const iso = (h) => new Date(HOY.getTime() - h * 3600e3).toISOString();
const dayStr = (off) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date(HOY.getTime() - off * 86400e3));
const base = (id, filas, rev, tecnicos, actividad) => ({ poligono: id, leido: 'x', distrito: 'LOS OLIVOS', total: { filas, rev, ap: 10, na: 5, oc: 2 }, validadores: [], tecnicos, actividad });
function datos(modo) {
  if (modo === 'viejo') return [261010266, 261010267, 261010268, 261010270, 261010271].map((id, i) => ({ poligono: String(id), leido: 'x', distrito: 'LOS OLIVOS', total: { filas: 1000, rev: 400 + i * 100, ap: 1, na: 1, oc: 1 }, validadores: [] }));
  return [
    base('261010266', 1200, 840, [{ nombre: 'CARLOS-ERIKA', hojas: 6, filas: 900, rev: 700 }, { nombre: 'NIKOL', hojas: 2, filas: 200, rev: 140 }, { nombre: 'SIN ASIGNAR', hojas: 1, filas: 100, rev: 0 }],
      [{ nombre: 'Carlos', ultima: iso(0.5), dias7: 6, activo: true }, { nombre: 'Fernanda', ultima: iso(30), dias7: 4, activo: true }, { nombre: 'Nikol', ultima: iso(24 * 2.5), dias7: 2, activo: true }, { nombre: 'Cuenta sin identificar', ultima: iso(24 * 6), dias7: 1, activo: true }, { nombre: 'Erika', ultima: iso(24 * 9), dias7: 0, activo: false }]),
    base('261010267', 800, 800, [{ nombre: 'RODRIGO-<img src=x onerror=alert(1)>', hojas: 4, filas: 800, rev: 800 }],
      [{ nombre: 'Rodrigo', ultima: iso(24 * 5), dias7: 1, activo: true }, { nombre: 'Marilú', ultima: iso(24 * 12), dias7: 0, activo: true }]),
    base('261010268', 1500, 300, [{ nombre: 'FERNANDA-MARILÚ', hojas: 7, filas: 1500, rev: 300 }], [{ nombre: 'Mónica', ultima: iso(24 * 4), dias7: 2, activo: true }]),
    base('261010270', 600, 100, [], []),
    base('261010271', 700, 650, [{ nombre: 'PATRICK-MARYURI-LINDA', hojas: 9, filas: 700, rev: 650 }], [{ nombre: 'Patrick', ultima: iso(2), dias7: 7, activo: true }])
  ];
}
const FOTO_AYER = (pols) => pols.map(p => ({ poligono: p.poligono, distrito: 'LOS OLIVOS', filas: p.total.filas, rev: Math.max(0, p.total.rev - 25), ap: 1, na: 1, oc: 1,
  tecnicos: (p.tecnicos || []).map(t => ({ nombre: t.nombre, filas: t.filas, rev: t.nombre === 'NIKOL' ? t.rev + 10 : Math.max(0, t.rev - 12) })) }));
async function abrir({ modo = 'nuevo', ancho = 1366, alto = 900, tema = 'oscuro', sinFoto = false, consola = [] } = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1, locale: 'es-PE', timezoneId: 'America/Lima' });
  const page = await ctx.newPage();
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) consola.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => consola.push('pageerror: ' + e.message));
  const pols = datos(modo);
  await page.addInitScript(([t, pols, fotos]) => { localStorage.setItem('vc-olivos-tema', t); window.__PO = pols; window.__FOTO = fotos; }, [tema, pols, sinFoto ? [] : [{ id: 'dia_' + dayStr(1), poligonos: modo === 'viejo' ? [] : FOTO_AYER(pols) }, { id: 'dia_' + dayStr(0), poligonos: FOTO_AYER(pols) }]]);
  const fake = {
    'firebase-app.js': `export const initializeApp=()=>({});`,
    'firebase-firestore.js': `export const getFirestore=()=>({});export const doc=(db,c,id)=>({c,id});export const collection=()=>({});export const query=()=>({});export const where=()=>({});export const documentId=()=>0;
export const getDocs=async()=>({docs:(window.__FOTO||[]).map(f=>({id:f.id,data:()=>({poligonos:f.poligonos})}))});
export const onSnapshot=(r,cb)=>{if(r.id==='resumen')setTimeout(()=>cb({exists:()=>true,data:()=>({poligonos:window.__PO,at:{toDate:()=>new Date()}}),metadata:{fromCache:false}}),20);else setTimeout(()=>cb({exists:()=>false,data:()=>({})}),20);return()=>{};};
export const getDoc=async()=>({exists:()=>false,data:()=>({})});export const addDoc=async()=>({});export const serverTimestamp=()=>0;`,
    'firebase-auth.js': `export const getAuth=()=>({});export const signInWithEmailAndPassword=async()=>{};export const signOut=async()=>{};export const onAuthStateChanged=(a,cb)=>{setTimeout(()=>cb({uid:'u',email:'t@x',isAnonymous:false}),10);};`,
    'firebase-app-check.js': `export const initializeAppCheck=()=>{};export class ReCaptchaV3Provider{}`
  };
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('file://')) return r.continue();
    const m = u.match(/firebasejs\/10\.12\.0\/([\w-]+\.js)/);
    if (m) return r.fulfill({ contentType: 'text/javascript', body: fake[m[1]] || '' });
    if (/script\.google\.com/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false }) });
    return r.abort();
  });
  await page.goto('file://' + path.resolve('olivos.html'));
  await page.waitForSelector('#actBody table, #actBody p', { timeout: 15000 });
  await page.waitForTimeout(500);
  return { browser, page, pols };
}
module.exports = { abrir, SP };
