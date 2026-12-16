'use strict';
/* Avance por técnico y actividad en Drive de olivos.html con Firebase simulado y datos inventados.
   Uso: node tests/olivos-control.test.js   (requiere playwright; desde la raíz del repo) */
const { abrir } = require('./olivos-arnes.js');
let fallos = 0;
const ok = (n, c, d) => { if (!c) fallos++; console.log((c ? '✓ ' : '✗ ') + n + (c ? '' : ': ' + JSON.stringify(d))); };
const leer = p => p.evaluate(() => ({
  av: [...document.querySelectorAll('#avTecBody tbody tr')].map(r => r.innerText.replace(/\s+/g, ' ').trim()),
  ac: [...document.querySelectorAll('#actBody tbody tr')].map(r => ({ t: r.innerText.replace(/\s+/g, ' ').trim(), off: r.classList.contains('off'), cls: [...r.querySelectorAll('.chip')].map(c => c.className) })),
  avTxt: document.querySelector('#avTecBody').innerText, acTxt: document.querySelector('#actBody').innerText,
  xss: !!document.querySelector('#avTecBody img,#actBody img'), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
(async () => {
  let consola = [];
  let { browser, page } = await abrir({ consola });
  let d = await leer(page);
  ok('avance: columnas y filas', d.av.length === 6 && /Carlos-Erika 266 6 700 \/ 900 78 % \+12 200/.test(d.av[0]), d.av[0]);
  ok('hoy: bajó -> "—" (nunca negativo)', / 266 2 140 \/ 200 70 % — 60/.test(d.av[1]) && !/\+-|−|-\d/.test(d.avTxt), d.av[1]);
  ok('texto escapado (sin HTML inyectado)', !d.xss && /<img/.test(d.avTxt));
  const col = n => d.ac.find(r => r.t.startsWith(n));
  ok('verde hoy/ayer', /green/.test(col('Carlos').cls[0]) && /green/.test(col('Fernanda').cls[0]) && /Hoy \d{1,2}:\d{2} [ap]\. m\./.test(col('Carlos').t) && /Ayer/.test(col('Fernanda').t));
  ok('ámbar 2 a 3 días; rojo más de 3', /amber/.test(col('Nikol').cls[0]) && /red/.test(col('Mónica').cls[0]) && /red/.test(col('Cuenta').cls[0]));
  ok('polígono completo (267): nadie en rojo', !col('Rodrigo').cls.some(c => /red/.test(c)) && !col('Marilú').cls.some(c => /red/.test(c)));
  ok('quien ya no trabaja: al final, gris, "Ya no está" con su última edición, sin rojo/ámbar', d.ac[d.ac.length - 1].t.startsWith('Erika') && d.ac[d.ac.length - 1].off && /Ya no está/.test(d.ac[d.ac.length - 1].t) && /Última edición: hace 9 días/.test(d.ac[d.ac.length - 1].t) && !/red|amber/.test(d.ac[d.ac.length - 1].cls.join()), d.ac[d.ac.length - 1]);
  ok('nota de la actividad', /Última edición detectada en el Excel\. Puede no incluir cada cambio pequeño\./.test(d.acTxt));
  await page.click('.node[data-i="0"]'); d = await leer(page);
  ok('al elegir un polígono filtra los dos cuadros', d.av.length === 3 && d.ac.length === 5 && d.av.every(r => /266/.test(r)), d);
  await page.click('#reset'); d = await leer(page);
  ok('"Ver todos" los muestra completos', d.av.length === 6 && d.ac.length === 9);
  ok('sin errores de consola', consola.length === 0, consola);
  await browser.close();

  for (const [nom, o] of [['resumen antiguo sin los campos nuevos', { modo: 'viejo' }], ['sin foto anterior', { sinFoto: true }]]) {
    consola = []; ({ browser, page } = await abrir(Object.assign({ consola }, o))); d = await leer(page);
    if (o.modo) ok(nom + ': "Aún sin datos" en ambos cuadros y el resto sigue', /Aún sin datos/.test(d.avTxt) && /Aún sin datos/.test(d.acTxt) && await page.locator('.node').count() === 5);
    else ok(nom + ': "Hoy" = —', d.av.length === 6 && d.av.every(r => / — \d/.test(r) || /—/.test(r.split(' % ')[1].slice(0, 3))), d.av);
    ok(nom + ': sin errores de consola', consola.length === 0, consola);
    await browser.close();
  }
  for (const [ancho, tema] of [[1366, 'oscuro'], [1366, 'claro'], [390, 'oscuro'], [390, 'claro']]) {
    consola = []; ({ browser, page } = await abrir({ ancho, tema, consola })); d = await leer(page);
    ok(`${ancho}px ${tema}: sin desborde horizontal ni errores`, d.sw <= d.cw && consola.length === 0, { d: [d.sw, d.cw], consola });
    await browser.close();
  }
  console.log(fallos ? '\n' + fallos + ' fallo(s)' : '\nTodo OK'); process.exit(fallos ? 1 : 0);
})();
