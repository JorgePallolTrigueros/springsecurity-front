'use strict';

const $ = selector => document.querySelector(selector);
const dialogo = $('dialog');
const muestra = globalThis.NEBULA_DEMO;
const planetas = {marte:'Marte', saturno:'Saturno', neptuno:'Neptuno'};
const etiquetas = {usuarios:'tripulante', proyectos:'misión', direcciones:'base', roles:'función'};
const bloques = ['misiones','tripulacion','bases'];
const formato = new Intl.DateTimeFormat('es-ES',{day:'numeric', month:'short',year:'numeric',timeZone:'UTC'});
let datos, sesion, activa, pagina = 0, reloj;
const editable = () => Boolean(muestra || sesion?.usuario);
const porId = (tipo,id) => datos[tipo].find(d => d.id === id);
const asignados = p => datos.usuarios.filter(u => u.proyectos.includes(p.id));
const nombre = u => u.nombre + ' ' + u.apellido;
const fecha = valor => formato.format(new Date(valor + 'T00:00Z'));
const numero = i => String(i).padStart(2,'0');
const normal = texto => texto.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');

function el(tag, texto = '', clase = '') {
  const nodo = document.createElement(tag);
  nodo.textContent = texto;
  if (clase) nodo.className = clase;
  return nodo;
}
function grupo(clase,...nodos) {
  const nodo = el('div','',clase);
  nodo.append(...nodos);
  return nodo;
}
function boton(texto, accion, clase) {
  const b = el('button',texto,clase);
  b.type = 'button';
  b.onclick = () => ejecutar(b,accion);
  return b;
}
function foto(src,clase) {
  const img = el('img','',clase);
  img.alt = '';
  img.src = 'arte/' + src;
  return img;
}
function retrato(n) { return foto('tripulante-' + n + '.svg','avatar'); }
function aviso(texto) {
  clearTimeout(reloj);
  $('#aviso').textContent = texto;
  reloj = setTimeout(() => $('#aviso').textContent='',3500);
}
function cerrar() { dialogo.close(); }
function modal(titulo,...nodos) {
  $('#error').textContent = '';
  $('#titDialogo').textContent = titulo;
  $('#contenido').replaceChildren(...nodos);
  if (!dialogo.open) dialogo.showModal();
  dialogo.scrollTop = 0;
  $('#cerrar').focus({preventScroll:true});
}
$('#cerrar').onclick = cerrar;

async function ejecutar(control,tarea) {
  if (control.disabled) return;
  control.disabled = true;
  $('#error').textContent = '';
  try { await tarea(); }
  catch(e) {
    const texto = e instanceof TypeError ? 'No se pudo completar la operación. Vuelve a intentarlo.' : e.message;
    if (dialogo.open) {
      $('#error').textContent = texto;
      $('#error').scrollIntoView({block:'nearest'});
    } else aviso(texto);
  } finally { control.disabled = false; }
}

async function api(ruta, method='GET', valores) {
  if (muestra) throw new Error('Esta demo funciona sin servidor.');
  const headers = {Accept:'application/json'};
  let body = valores;
  if (method !== 'GET') {
    headers['X-CSRF-TOKEN'] = sesion.csrf;
    if (valores && !(valores instanceof URLSearchParams)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(valores);
    }
  }
  const resp = await fetch('/api/' + ruta, {method,headers,body,credentials:'same-origin',cache:'no-store',
    redirect:'error', signal:AbortSignal.timeout(20000)});
  const resultado = resp.status === 204 ? null : await resp.json().catch(() => null);
  if (!resp.ok) {
    if (resp.status === 401 || resp.status === 403) {
      if (sesion?.usuario) location.reload();
      else if (ruta !== 'sesion') sesion = await api('sesion');
    }
    throw new Error(resultado?.error || 'No se pudo completar la operación.');
  }
  return resultado;
}

// En la copia estática los cambios solo afectan a esta visita.
async function guardar(tipo,id,ficha) {
  if (!muestra) return api(tipo + (id ? '/' + id : ''), id ? 'PUT' : 'POST', ficha);
  const lista = datos[tipo];
  if (['roles','direcciones'].includes(tipo) && lista.some(d =>
      d.id !== id && normal(d.nombre) === normal(ficha.nombre))) throw new Error('Ya existe ese nombre.');
  const item = {id:id ?? Math.max(0,...lista.map(d => d.id))+1,...ficha};
  if (id) lista[lista.findIndex(d => d.id === id)] = item;
  else lista.push(item);
  return item;
}

function eliminar(tipo,d) {
  return boton('Eliminar', async () => {
    const uso = tipo === 'proyectos' ? asignados(d).length
      : tipo === 'roles' ? datos.usuarios.some(u => u.rolId === d.id)
      : tipo === 'direcciones' && datos.usuarios.some(u => u.direccionId === d.id);
    if (uso) throw new Error('Hay tripulantes asignados. Cambia sus fichas antes de eliminar este registro.');
    if (!confirm('¿Eliminar «' + (tipo === 'usuarios' ? nombre(d) : d.nombre) + '»?')) return;
    if (muestra) datos[tipo] = datos[tipo].filter(e => e.id !== d.id);
    else await api(tipo + '/' + d.id, 'DELETE');
    await refrescar('Registro eliminado');
  },'peligro');
}

function tarjeta(u) {
  const b = boton('',() => verPersona(u),'tarjeta');
  b.dataset.tripulante = u.id;
  b.append(retrato(u.avatar),grupo('identidad',el('strong',nombre(u)),el('span',porId('roles',u.rolId).nombre)),
    el('span','↗','flecha'));
  b.setAttribute('aria-label','Ver ficha de ' + nombre(u));
  return b;
}
function verPersona(u) {
  const datosPersona = grupo('persona',retrato(u.avatar),grupo('identidad',
    el('strong',porId('roles',u.rolId).nombre),el('span','Base · ' + porId('direcciones',u.direccionId).nombre)));
  const enlaces = u.proyectos.map(id => boton(porId('proyectos',id).nombre + ' ↗', () => irMision(id)));
  const acciones = editable() ? [boton('Editar tripulante',() => editarUsuario(u),'oscuro')] : [];
  modal(nombre(u),datosPersona,el('h3','Misiones asignadas'),
    grupo('acciones',...(enlaces.length ? enlaces : [el('p','Sin asignaciones')])),...acciones);
}

function irMision(id) {
  cerrar();
  activa = id;
  if (location.hash !== '#misiones') location.hash = 'misiones';
  else navegar();
}
function verMision(p) {
  const tripulacion = asignados(p).map(tarjeta);
  modal(p.nombre,foto(p.planeta+'.jpg','postal'),el('p',p.descripcion),
    el('p',planetas[p.planeta] + ' · ' + fecha(p.inicio) + ' – ' + fecha(p.fin)),
    el('strong','Progreso del proyecto · ' + p.progreso + ' %'),
    el('h3','Tripulación'), grupo('lista',...(tripulacion.length ? tripulacion : [el('p','Sin asignaciones')])),
    ...(editable() ? [boton('Editar misión',() => editarMision(p),'oscuro')] : []));
}

function misiones(paso = 0) {
  const lista = datos.proyectos;
  const total = lista.length;
  $('.visor').hidden = $('.medidas').hidden = $('#asignados').hidden =
    $('#misiones .titulo').hidden = !total;
  $('#nueva').hidden = !editable();
  $('#indice').replaceChildren();
  if (!total) {
    $('#indice').append(el('p','Todavía no hay misiones.'));
    return;
  }
  const i = (Math.max(0,lista.findIndex(p => p.id === activa)) + paso + total) % total;
  const p = lista[i];
  activa = p.id;
  $('#codigo').textContent = 'Misión ' + numero(p.id) + '  /  ' + planetas[p.planeta];
  $('#nombreMision').textContent = p.nombre;
  $('#objetivo').textContent = p.descripcion;
  $('#espacio').src = 'arte/' + p.planeta + '.jpg';
  $('#ficha').onclick = () => verMision(p);
  $('#editar').hidden = !editable();
  $('#editar').onclick = () => editarMision(p);
  $('.pasos').hidden = total < 2;
  $('#paso').textContent = numero(i+1) + ' / ' + numero(total);
  $('#inicio').textContent = fecha(p.inicio);
  $('#fin').textContent = fecha(p.fin);
  $('#destino').textContent = planetas[p.planeta];
  $('#valor').textContent = p.progreso + ' %';
  $('#barra').value = p.progreso;
  const equipo = asignados(p);
  $('#cantidad').textContent = equipo.length;
  $('#asignados').replaceChildren(...(equipo.length ? equipo.map(tarjeta) :
    [el('p','Asigna tripulantes desde sus fichas.')]));
  for (const m of lista) {
    const b = boton('',() => irMision(m.id),'mini');
    b.setAttribute('aria-pressed',String(m.id === activa));
    b.append(foto(m.planeta+'.jpg'),grupo('identidad',el('strong',m.nombre),el('span',planetas[m.planeta]+' · '+m.progreso+' %')));
    $('#indice').append(b);
  }
  if (paso && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('.cielo').animate([{opacity:.3,scale:1.05},{opacity:1,scale:1}],{duration:570,easing:'ease-out'});
  }
}

function opciones(select,lista,titulo) {
  const valor = select.value;
  select.replaceChildren(...(titulo ? [new Option(titulo,'')] : []),...lista.map(d=>new Option(d.nombre,d.id)));
  if (valor && lista.some(d=>String(d.id) === valor)) select.value = valor;
}
function equipo() {
  const texto = normal($('#buscar').value.trim());
  const base = Number($('#base').value);
  const mision = Number($('#porMision').value);
  const lista = datos.usuarios.filter(u => (!base || u.direccionId === base) && (!mision || u.proyectos.includes(mision)) &&
    normal(nombre(u)+' '+porId('roles',u.rolId).nombre).includes(texto));
  const fin = Math.ceil(lista.length/12);
  pagina = Math.max(0,Math.min(pagina,fin-1));
  $('#alta').hidden = !editable();
  $('#equipo').replaceChildren(...(lista.length ? lista.slice(12*pagina,12*(pagina+1)).map(tarjeta)
    : [el('p',datos.usuarios.length ? 'Sin coincidencias. Prueba otro filtro.' : 'Todavía no hay tripulantes.')]));
  const anterior = boton('← Anterior',()=>{pagina--; equipo();});
  const siguiente = boton('Siguiente →',()=>{pagina++; equipo();});
  anterior.disabled = !pagina;
  siguiente.disabled = pagina+1 === fin;
  $('#paginas').replaceChildren(...(fin>1 ? [anterior,el('span',pagina+1+' / '+fin),siguiente] : []));
}

function bases() {
  $('#catalogos').replaceChildren();
  for (const [tipo,titulo,campo] of [['direcciones','Bases','direccionId'],['roles','Funciones','rolId']]) {
    const bloque = grupo('bloque',el('h2',titulo));
    for (const item of datos[tipo]) {
      const n = datos.usuarios.filter(u => u[campo] === item.id).length;
      const fila = grupo('linea',el('strong',item.nombre),el('span',n+(n===1?' persona':' personas')));
      if (editable()) fila.append(boton('Editar',()=>editarOpcion(tipo,item)));
      bloque.append(fila);
    }
    if (editable()) bloque.append(boton('＋ Nueva '+etiquetas[tipo],()=>editarOpcion(tipo),'oscuro'));
    $('#catalogos').append(bloque);
  }
}

function campo(titulo,name,valor='',tipo='text',extra={}) {
  const label = el('label',titulo);
  const control = el(tipo === 'textarea' ? tipo : 'input');
  if (tipo !== 'textarea') control.type = tipo;
  Object.assign(control,{name,required:true,value:valor ?? ''},extra);
  if (control.type === 'text') control.pattern = '.*\\S.*';
  label.append(control);
  return label;
}
function selector(titulo,name,lista,valor) {
  const label = el('label',titulo);
  const control = el('select');
  control.name = name;
  control.required = true;
  opciones(control,lista,'Selecciona');
  control.value = valor ?? '';
  label.append(control);
  return label;
}
function formulario(texto,tarea,...campos) {
  const form = el('form');
  form.method = 'post';
  const enviar = el('button',texto,'oscuro');
  enviar.type = 'submit';
  form.append(...campos,enviar);
  form.onsubmit = evento => {
    evento.preventDefault();
    ejecutar(enviar,async () => {
      const datosForm = new FormData(form);
      await tarea(Object.fromEntries(datosForm),datosForm);
    });
  };
  return form;
}

function editor(tipo,d,preparar,...campos) {
  const titulo = (d.id ? 'Editar ' : tipo === 'usuarios' ? 'Nuevo ' : 'Nueva ') + etiquetas[tipo];
  const form = formulario('Guardar cambios', async (valores,formData) => {
    for (const k in valores) valores[k] = valores[k].trim();
    const resultado = await guardar(tipo,d.id,preparar(valores,formData));
    if (tipo === 'proyectos') activa = resultado.id;
    await refrescar('Cambios guardados');
  },...campos);
  if (d.id) form.append(eliminar(tipo,d));
  modal(titulo,form);
}
function editarOpcion(tipo,d={}) {
  editor(tipo,d,v=>v,campo('Nombre','nombre',d.nombre,'text',{maxLength:60}));
}
function editarMision(p={}) {
  const destinos = Object.entries(planetas).map(([id,nombre])=>({id,nombre}));
  editor('proyectos',p,v=>{
    if (!v.descripcion) throw new Error('Describe el objetivo de la misión.');
    if (v.fin < v.inicio) throw new Error('El regreso debe ser posterior o igual al despegue.');
    v.progreso = Number(v.progreso);
    return v;
  },campo('Nombre','nombre',p.nombre,'text',{maxLength:50}),
    campo('Objetivo','descripcion',p.descripcion,'textarea',{maxLength:350,rows:3}),
    grupo('par',selector('Destino','planeta',destinos,p.planeta),
      campo('Progreso (%)','progreso',p.progreso ?? 0,'number',{min:0,max:100})),
    grupo('par',campo('Despegue','inicio',p.inicio,'date',{min:'1000-01-01',max:'9999-12-31'}),
      campo('Regreso','fin',p.fin,'date',{min:'1000-01-01',max:'9999-12-31'})));
}

async function editarUsuario(d={}) {
  if (!datos.direcciones.length || !datos.roles.length) {
    return modal('Nuevo tripulante',el('p','Para incorporar a alguien, primero crea una base y una función.'),
      boton('Crear bases y funciones',()=>{cerrar();location.hash='bases';},'oscuro'));
  }
  const u = d.id && !muestra ? await api('usuarios/'+d.id) : d;
  const galeria = el('fieldset','','retratos');
  galeria.append(el('legend','Retrato'));
  for (let i=1;i<=8;i++) {
    const label = el('label');
    const radio = el('input');
    Object.assign(radio,{type:'radio',name:'avatar',value:i,checked:(u.avatar ?? 1) === i});
    radio.setAttribute('aria-label','Retrato '+i);
    label.append(radio,retrato(i));
    galeria.append(label);
  }
  const misiones = el('fieldset','','elecciones');
  misiones.append(el('legend','Misiones asignadas'));
  for (const p of datos.proyectos) {
    const label = el('label');
    const check = el('input');
    Object.assign(check,{type:'checkbox',name:'proyectos',value:p.id,checked:u.proyectos?.includes(p.id) ?? false});
    label.append(check,p.nombre);
    misiones.append(label);
  }
  if (!datos.proyectos.length) misiones.append(el('p','Aún no hay misiones.'));
  const privado = el('details');
  if (!muestra) {
    privado.append(el('summary','Datos privados opcionales'),
      ...(sesion.demo ? [el('p','Demo compartida. Utiliza únicamente datos de prueba.')] : []),
      grupo('par',campo('Correo','correo',u.correo,'email',{required:false,maxLength:100}),
        campo('Teléfono','telefono',u.telefono,'tel',{required:false,maxLength:20})),
      grupo('par',campo('DNI','dni',u.dni,'text',{required:false,maxLength:20}),
        campo('Edad','edad',u.edad,'number',{required:false,min:0,max:130})));
  }
  editor('usuarios',u,(v,fd)=>{
    for (const k of ['rolId','direccionId','avatar']) v[k] = Number(v[k]);
    v.proyectos = fd.getAll('proyectos').map(Number);
    if (v.proyectos.length>50) throw new Error('Selecciona un máximo de 50 misiones.');
    if (!muestra) v.edad = v.edad ? Number(v.edad) : null;
    return v;
  },galeria,grupo('par',campo('Nombre','nombre',u.nombre,'text',{maxLength:50}),
      campo('Apellido','apellido',u.apellido,'text',{maxLength:50})),
    grupo('par',selector('Base','direccionId',datos.direcciones,u.direccionId),
      selector('Función','rolId',datos.roles,u.rolId)),misiones,...(muestra ? [] : [privado]));
}

function navegar() {
  if (!datos) return;
  const ruta = location.hash.slice(1);
  const seccion = bloques.includes(ruta) ? ruta : 'misiones';
  for (const nombre of bloques) {
    $('#'+nombre).hidden = seccion !== nombre;
    const a = $('nav a[href="#'+nombre+'"]');
    if (nombre===seccion) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  if (/^mision-\d+$/.test(ruta)) activa = Number(ruta.slice(7));
  if (seccion === 'misiones') misiones();
  if (seccion === 'tripulacion') equipo();
  if (seccion === 'bases') bases();
  if (/^usuario-\d+$/.test(ruta)) {
    const u = porId('usuarios',Number(ruta.slice(8)));
    if (u) verPersona(u);
  }
  if (ruta==='acceso' && !muestra && !sesion.usuario && sesion.demo) acceso();
  window.scrollTo(0,0);
}
async function refrescar(mensaje) {
  if (mensaje) cerrar();
  if (!muestra) datos = await api('equipo');
  opciones($('#base'),datos.direcciones,'Todas las bases');
  opciones($('#porMision'),datos.proyectos,'Todas las misiones');
  if (mensaje && /^#(usuario-|mision-|acceso)/.test(location.hash)) history.replaceState(null,'','#misiones');
  navegar();
  if (mensaje) aviso(mensaje);
}
function acceso() {
  if (sesion.usuario) {
    modal('Sesión de '+sesion.usuario,boton('Cerrar sesión', async()=>{
      await api('logout','POST');
      location.replace('./');
    },'oscuro'));
    return;
  }
  if (sesion.demo) {
    modal('Gestionar el equipo',el('p','La base de prueba es compartida y se reinicia al apagar el servidor. Usa datos ficticios.'),
      boton('Entrar como gestor',async()=>{await api('demo','POST');location.replace('./');},'oscuro'));
    return;
  }
  modal('Acceso al centro de misiones',formulario('Entrar',async v=>{
    await api('login','POST',new URLSearchParams(v));
    location.replace('./');
  },campo('Usuario','username','','text',{autocomplete:'username'}),
    campo('Contraseña','password','','password',{autocomplete:'current-password'})));
}

$('#anterior').onclick = () => misiones(-1);
$('#siguiente').onclick = () => misiones(1);
$('#nueva').onclick = () => editarMision();
$('#alta').onclick = () => ejecutar($('#alta'),()=>editarUsuario());
$('#sesion').onclick = acceso;
$('#restaurar').onclick = () => {
  if (confirm('¿Recuperar la tripulación y las misiones originales? Se perderán los cambios de esta visita.')) location.reload();
};
$('#buscar').oninput = $('#base').onchange = $('#porMision').onchange = () => {pagina=0;equipo();};
window.addEventListener('hashchange',()=>{cerrar();navegar();});

async function iniciar() {
  if (muestra) {
    datos = structuredClone(muestra);
    $('#restaurar').hidden = false;
    $('#volver').hidden = !location.pathname.includes('/demos/nebula/');
    $('#modo').textContent = 'Demo · Los cambios se borran al recargar.';
  } else {
    sesion = await api('sesion');
    $('#modo').textContent = sesion.demo ? 'Demo local · Datos ficticios y temporales' : 'Centro de misiones';
    $('#sesion').textContent = sesion.usuario || (sesion.demo ? 'Gestionar' : 'Entrar');
    $('#sesion').hidden = false;
    if (!sesion.usuario && !sesion.demo) {
      $('#estado').replaceChildren(el('h1','Centro de misiones'),el('p','Inicia sesión para ver los proyectos y la tripulación.'));
      acceso();
      return;
    }
  }
  await refrescar();
  $('#estado').replaceChildren();
}
iniciar().catch(()=>{
  $('#estado').replaceChildren('No se pudo cargar el equipo. ',boton('Reintentar',()=>location.reload()));
});
