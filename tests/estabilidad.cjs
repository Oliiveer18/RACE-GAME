const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const root = path.join(__dirname, '..');
const origin = 'http://race.test';
const siguiente = '20991231235959';
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

async function main() {
  const b = await chromium.launch({executablePath: process.env.RACE_CHROMIUM_PATH || undefined, args});
  try {
    const build = JSON.parse(await fs.readFile(path.join(root, 'version.json'), 'utf8'));
    for (const vehiculo of ['moto', 'coche']) {
      const ctx = await b.newContext(devices['iPhone 13']);
      try {
        let versionLista;
        const version = new Promise(resolve => { versionLista = resolve; });
        await ctx.route('**/*', async route => {
          const u = new URL(route.request().url());
          if (u.origin === origin) {
            if (u.pathname === '/version.json') { await version; return route.fulfill({ json:build.b === siguiente ? build : {b:siguiente} }); }
            if (u.pathname === '/') return route.fulfill({ path:path.join(root,'index.html'), contentType:'text/html' });
          }
          if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.endsWith('/three.module.js')) {
            if (!process.env.RACE_THREE_PATH) return route.continue();
            return route.fulfill({path:process.env.RACE_THREE_PATH,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});
          }
          return route.abort();
        });
        const p = await ctx.newPage(), errores = [];
        p.on('pageerror', e => errores.push(e.message));
        await p.goto(origin + '/?qa=1#carrera');
        await p.waitForFunction(() => !!window.__juego);
        assert.deepEqual(await p.evaluate(() => __entornosGPU().filter(Boolean)), [[768,1024]]);
        assert.equal(await p.evaluate(() => __r.getContext().getContextAttributes().antialias), true);
        assert.equal(await p.evaluate(() => __r.getPixelRatio()), 1.5);
        if (vehiculo === 'coche') await p.locator('#eleccion button[data-v=coche]').tap();
        // Evita que el tráfico aleatorio termine esta prueba de estabilidad antes de comprobarla.
        await p.evaluate(() => { __juego.inv = 120; });
        await p.locator('#jugar').tap();
        assert.equal(await p.evaluate(() => __juego.vehiculo), vehiculo);
        await p.keyboard.down('ArrowUp');
        versionLista();
        await p.waitForFunction(() => !document.getElementById('aplicarVersion').hidden);
        await p.waitForFunction(() => __juego.dist > 1);
        assert.equal(new URL(p.url()).searchParams.has('v'), false);
        assert.equal(await p.evaluate(() => __juego.jugando), true);
        assert.equal(await p.locator('#aplicarVersion').isVisible(), false);
        await p.keyboard.up('ArrowUp');

        if (vehiculo === 'coche') {
          const soporta = await p.evaluate(() => !!__r.getContext().getExtension('WEBGL_lose_context'));
          assert.ok(soporta, 'No se puede simular pérdida WebGL con este navegador');
          await p.evaluate(() => { __r.forceContextLoss(); });
          await p.locator('#recuperacionGrafica').waitFor({state:'visible'});
          const antes = await p.evaluate(() => __juego.dist);
          await p.evaluate(() => { __r.forceContextRestore(); });
          await p.locator('#recuperacionGrafica').waitFor({state:'hidden',timeout:20000});
          assert.ok(await p.evaluate(d => __juego.jugando && __juego.dist >= d, antes));
          await p.keyboard.down('ArrowUp');
          await p.waitForFunction(d => __juego.dist > d + 1, antes);
          await p.keyboard.up('ArrowUp');
          assert.equal(new URL(p.url()).searchParams.has('v'), false);
          await p.evaluate(() => { __juego.dist = 950; });
          await p.waitForFunction(() => __entornosGPU().filter(Boolean).length === 2);
          await p.evaluate(() => { __juego.dist = 1110; });
          await p.waitForFunction(() => __juego.zona === 1);
          assert.deepEqual(await p.evaluate(() => __entornosGPU().filter(Boolean)), [[768,1024]]);
        }

        // La navegación se hace solo al pulsar Actualizar desde el menú.
        await p.reload();
        await p.locator('#aplicarVersion').waitFor({state:'visible'});
        await p.locator('#aplicarVersion').tap();
        await p.waitForURL(u => u.searchParams.get('v') === siguiente);
        assert.equal(new URL(p.url()).searchParams.get('qa'), '1');
        assert.equal(new URL(p.url()).hash, '#carrera');
        assert.deepEqual(errores, []);
        console.log('PASS', vehiculo, ': actualización tardía y salida explícita' + (vehiculo === 'coche' ? '; pérdida y recuperación WebGL' : ''));
      } finally { await ctx.close(); }
    }
  } finally { await b.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
