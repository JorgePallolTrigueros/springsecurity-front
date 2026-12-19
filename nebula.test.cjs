const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const leer = nombre => fs.readFileSync(path.join(__dirname, nombre), 'utf8');
const texto = leer('datos.js').trim();
const datos = JSON.parse(texto.replace(/^globalThis\.NEBULA_DEMO\s*=\s*/, '').replace(/;$/, ''));

test('la muestra contiene solo las colecciones públicas y usa identificadores únicos', () => {
  assert.deepEqual(Object.keys(datos).sort(), ['direcciones','proyectos','roles','usuarios']);
  for (const lista of Object.values(datos)) {
    assert.equal(new Set(lista.map(d => d.id)).size, lista.length);
    assert(lista.every(d => Number.isSafeInteger(d.id) && d.id>0 && d.nombre.trim()));
  }
  assert.doesNotMatch(texto, /"(correo|dni|telefono|edad|token|clave|password|csrf)"\s*:/i);
});

test('la tripulación tiene una base, una función y misiones válidas', () => {
  assert.equal(datos.usuarios.length, 8);
  for (const u of datos.usuarios) {
    assert(datos.direcciones.some(d => d.id === u.direccionId));
    assert(datos.roles.some(r => r.id === u.rolId));
    assert.equal(new Set(u.proyectos).size, u.proyectos.length);
    for(const id of u.proyectos) assert(datos.proyectos.some(p => p.id === id));
    assert.match(leer('arte/tripulante-'+u.avatar+'.svg'), /<svg/);
  }
});

test('los destinos y plazos de la muestra son coherentes', () => {
  assert.equal(datos.proyectos.length, 3);
  for (const p of datos.proyectos) {
    assert(Date.parse(p.inicio) <= Date.parse(p.fin));
    assert(Number.isInteger(p.progreso) && p.progreso >= 0 && p.progreso <= 100);
    assert(['marte','saturno','neptuno'].includes(p.planeta));
    assert(fs.existsSync(path.join(__dirname,'arte',p.planeta+'.jpg')));
  }
});

test('el panel carga la muestra antes de arrancar y sus recursos son locales', () => {
  const html = leer('index.html');
  assert.match(html,/default-src 'none'/);
  assert.deepEqual([...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]),['datos.js','nebula.js']);
  for(const [,ruta] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    if(ruta.startsWith('#') || ruta==='../../proyectos.html') continue;
    assert(fs.existsSync(path.join(__dirname,ruta)),ruta);
  }
});
