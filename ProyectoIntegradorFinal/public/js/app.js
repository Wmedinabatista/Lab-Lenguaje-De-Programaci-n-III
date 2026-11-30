const $ = (selector, root = document) => root.querySelector(selector);
const loginScreen = $('#login-screen');
const appShell = $('#app-shell');
const loginForm = $('#login-form');
const loginError = $('#login-error');
const menuContainer = $('#exercise-menu');
const contentArea = $('#content-area');
const toast = $('#toast');
let menuItems = [];
let activeExercise = null;
let editingContactId = null;
let wizardStep = 0;
let wizardData = { nombre: '', apellido: '', telefono: '', correo: '', direccion: '' };

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
function notify(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => toast.classList.remove('show'), 2800);
}
async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    showLogin();
    throw new Error(data.error || 'La sesión expiró. Inicia sesión nuevamente.');
  }
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la solicitud.');
  return data;
}
function showLogin() {
  appShell.hidden = true;
  loginScreen.hidden = false;
}
async function showApp(username) {
  loginScreen.hidden = true;
  appShell.hidden = false;
  $('#current-user').textContent = username || 'Usuario';
  await loadMenu();
  renderHome();
}
loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  loginError.textContent = '';
  const form = new FormData(loginForm);
  const button = $('button[type="submit"]', loginForm);
  button.disabled = true;
  try {
    const result = await api('/api/login', { method: 'POST', body: JSON.stringify({ usuario: form.get('usuario'), password: form.get('password') }) });
    loginForm.reset();
    await showApp(result.usuario);
  } catch (error) {
    loginError.textContent = error.message;
  } finally { button.disabled = false; }
});
$('#toggle-password').addEventListener('click', () => {
  const input = $('#password');
  input.type = input.type === 'password' ? 'text' : 'password';
});
$('#logout-button').addEventListener('click', async () => {
  try { await api('/api/logout', { method: 'POST' }); } catch (_) {}
  showLogin();
  notify('Sesión cerrada.');
});
async function loadMenu() {
  const data = await api('/api/menu');
  menuItems = data.menu || [];
  menuContainer.replaceChildren();
  menuItems.forEach(item => {
    const button = document.createElement('button');
    button.className = 'menu-link';
    button.type = 'button';
    button.dataset.exercise = item.id;
    const number = document.createElement('span');
    number.className = 'menu-number';
    number.textContent = item.id;
    const text = document.createElement('span');
    text.className = 'menu-text';
    text.textContent = item.title;
    button.append(number, text);
    button.addEventListener('click', () => openExercise(item.id));
    menuContainer.append(button);
  });
}
function renderHome() {
  activeExercise = null;
  $('#current-crumb').textContent = 'Inicio';
  menuContainer.querySelectorAll('.menu-link').forEach(button => button.classList.remove('active'));
  contentArea.innerHTML = `
    <div class="welcome-head"><div><span class="eyebrow">ESPACIO DE APRENDIZAJE</span><h1>Proyecto integrador</h1><p>Los ejercicios de la asignatura, organizados en el mismo orden de los mandatos.</p></div><div class="welcome-icon">✦</div></div>
    <div class="overview-strip"><div><strong>17</strong><span>Ejercicios integrados</span></div><div><strong>JSON</strong><span>Menú dinámico</span></div><div><strong>CRUD</strong><span>Base de datos SQLite</span></div><div><strong>Web</strong><span>Acceso desde navegador</span></div></div>
    <div class="section-heading"><div><span class="eyebrow">CONTENIDO DEL PROYECTO</span><h2>Selecciona un ejercicio</h2></div><span class="order-note">Orden original del PDF</span></div>
    <div id="home-grid" class="home-grid"></div>`;
  const grid = $('#home-grid');
  menuItems.forEach(item => {
    const card = document.createElement('button');
    card.className = 'exercise-card';
    card.type = 'button';
    card.innerHTML = `<div class="card-top"><span class="card-number">EJERCICIO ${item.id}</span><span class="card-arrow">↗</span></div><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.description)}</p>`;
    card.addEventListener('click', () => openExercise(item.id));
    grid.append(card);
  });
}
function headerFor(item) {
  return `<div class="exercise-header"><div><span class="eyebrow">EJERCICIO ${item.id} · LABORATORIO III</span><h1>${escapeHTML(item.title)}</h1><p>${escapeHTML(item.description)}</p></div><span class="exercise-number">${item.id} / 17</span></div>`;
}
function resourceLink(url, label, download = false) {
  return `<a class="resource-link" href="${url}" target="_blank" rel="noopener" ${download ? 'download' : ''}>↗ ${escapeHTML(label)}</a>`;
}
async function openExercise(id) {
  const item = menuItems.find(entry => entry.id === id);
  if (!item) return;
  activeExercise = item;
  $('#current-crumb').textContent = item.title;
  menuContainer.querySelectorAll('.menu-link').forEach(button => button.classList.toggle('active', button.dataset.exercise === id));
  if (window.innerWidth <= 760) closeSidebar();
  contentArea.innerHTML = headerFor(item) + '<div class="content-card"><p class="empty-state">Cargando ejercicio…</p></div>';
  contentArea.focus({ preventScroll: true });
  try {
    if (item.type === 'pdf') renderPDF(item);
    else if (item.type === 'html') renderHTML(item);
    else if (item.type === 'playwright') renderPlaywright(item);
    else if (item.type === 'gherkin') renderGherkin(item);
    else if (item.type === 'k6') await renderK6(item);
    else if (item.type === 'contacts') await renderContactsExercise(item);
    else if (item.type === 'cedula') renderCedula(item);
    else if (item.type === 'chatbot') renderChatbot(item);
  } catch (error) {
    contentArea.insertAdjacentHTML('beforeend', `<div class="content-card"><p class="validator-result error">${escapeHTML(error.message)}</p></div>`);
  }
}
function renderPDF(item) {
  contentArea.innerHTML = headerFor(item) + `<div class="resource-actions">${resourceLink(item.resource, 'Abrir documento PDF')}${resourceLink(item.resource, 'Ver / descargar PDF', true)}</div><div class="content-card"><iframe class="resource-frame pdf-frame" src="${item.resource}" title="${escapeHTML(item.title)}" loading="lazy"></iframe></div>`;
}
function renderHTML(item) {
  contentArea.innerHTML = headerFor(item) + `<div class="resource-actions">${resourceLink(item.resource, 'Abrir ejercicio en otra pestaña')}</div><div class="content-card"><iframe class="resource-frame" src="${item.resource}" title="${escapeHTML(item.title)}" loading="lazy"></iframe></div>`;
}
function renderPlaywright(item) {
  const base = '/originales/Pruebas Automatizadas de UI y API con Playwright o Cypress/';
  contentArea.innerHTML = headerFor(item) + `
    <div class="info-grid"><div class="info-tile"><strong>Playwright</strong><span>Automatización UI y API</span></div><div class="info-tile"><strong>3+</strong><span>Casos de interfaz</span></div><div class="info-tile"><strong>2+</strong><span>Pruebas de API</span></div></div>
    <div class="report-layout"><section class="report-box"><h3>Alcance de la práctica</h3><p>El proyecto original contiene un catálogo Pokémon que consume PokéAPI y pruebas automatizadas para validar la navegación, la búsqueda, el detalle de Pokémon y las respuestas HTTP/JSON.</p><ul><li>Validación del título y secciones de la página.</li><li>Navegación entre Inicio, Catálogo y Acerca de.</li><li>Búsqueda de Pikachu y manejo de búsquedas inexistentes.</li><li>Pruebas de API para respuestas HTTP 200 y 404 y contenido JSON.</li></ul><div class="resource-actions">${resourceLink(base+'index.html','Abrir catálogo')}${resourceLink(base+'playwright-report/index.html','Abrir reporte de Playwright')}${resourceLink(base+'README.md','README de la práctica')}</div></section>
    <section class="report-box"><h3>Evidencias incluidas</h3><div class="report-images"><img src="${base}artifacts/ui-01-home.png" alt="Captura de la página principal"><img src="${base}artifacts/ui-03-busqueda-pikachu.png" alt="Captura de búsqueda de Pikachu"></div><p>Las pruebas se ejecutan desde la carpeta original del proyecto con <code>npm install</code>, <code>npx playwright install chromium</code> y <code>npm test</code>.</p><div class="resource-actions">${resourceLink(base+'tests/ui.spec.js','Pruebas UI')}${resourceLink(base+'tests/api.spec.js','Pruebas API')}${resourceLink(base+'package.json','package.json')}</div></section></div>`;
}
function renderGherkin(item) {
  const base = '/originales/Pruebas BDD con Gherkin/';
  contentArea.innerHTML = headerFor(item) + `<div class="info-grid"><div class="info-tile"><strong>5</strong><span>Escenarios BDD</span></div><div class="info-tile"><strong>Given</strong><span>Condición inicial</span></div><div class="info-tile"><strong>When / Then</strong><span>Acción y resultado</span></div></div><div class="content-card"><div class="resource-actions">${resourceLink(base+'index.html','Abrir GameVault')}${resourceLink(base+'features/carrito.feature','Ver archivo Gherkin')}${resourceLink(base+'README.md','README de la práctica')}</div><iframe class="resource-frame" src="${base}index.html" title="Tienda GameVault" loading="lazy"></iframe></div><div class="content-card" style="margin-top:14px"><h3>Qué validan los escenarios</h3><ol class="report-list"><li>Agregar un videojuego disponible al carrito.</li><li>Agregar dos videojuegos diferentes.</li><li>Rechazar un videojuego agotado.</li><li>Comprobar el estado del carrito vacío.</li><li>Incrementar la cantidad al agregar dos veces el mismo videojuego.</li></ol><p class="muted-note">Para repetir la ejecución automatizada: instala las dependencias en la carpeta original, inicia el servidor y ejecuta <code>npm test</code>.</p></div>`;
}
async function renderK6(item) {
  const base = '/originales/Pruebas de Performance con JMeter, k6 o Postman/';
  let metrics = {};
  try { const data = await fetch(base+'results/resumen.json').then(r => r.json()); metrics = data.metrics || {}; } catch (_) {}
  const pct = value => value == null ? '—' : `${(value * 100).toFixed(2)}%`;
  const ms = value => value == null ? '—' : `${Number(value).toFixed(2)} ms`;
  contentArea.innerHTML = headerFor(item) + `<div class="info-grid"><div class="info-tile"><strong>${metrics.total_http_requests ?? '—'}</strong><span>Solicitudes HTTP</span></div><div class="info-tile"><strong>${ms(metrics.response_time_avg_ms)}</strong><span>Tiempo medio</span></div><div class="info-tile"><strong>${ms(metrics.response_time_p95_ms)}</strong><span>Percentil 95 (p95)</span></div></div><div class="report-layout"><section class="report-box"><h3>Resultados de la ejecución registrada</h3><table class="data-table"><tbody><tr><th>Iteraciones</th><td>${metrics.iterations ?? '—'}</td></tr><tr><th>Máximo de usuarios virtuales</th><td>${metrics.virtual_users_max ?? '—'}</td></tr><tr><th>Solicitudes por segundo</th><td>${metrics.requests_per_second == null ? '—' : Number(metrics.requests_per_second).toFixed(2)}</td></tr><tr><th>Solicitudes fallidas</th><td>${pct(metrics.failed_request_rate)}</td></tr><tr><th>Checks correctos</th><td>${pct(metrics.checks_passed_rate)}</td></tr><tr><th>Tiempo mínimo</th><td>${ms(metrics.response_time_min_ms)}</td></tr><tr><th>Tiempo máximo</th><td>${ms(metrics.response_time_max_ms)}</td></tr></tbody></table><p>Los resultados corresponden a la ejecución documentada en el archivo resumen.json incluido en el ZIP, no a una nueva medición de esta plataforma.</p></section><section class="report-box"><h3>Archivos de la práctica</h3><p>La prueba original utiliza k6 contra JSONPlaceholder con una carga progresiva de hasta cinco usuarios virtuales.</p><div class="resource-actions">${resourceLink(base+'results/reporte.html','Abrir reporte HTML')}${resourceLink(base+'results/resumen.json','Ver métricas JSON')}${resourceLink(base+'tests/performance.js','Ver script k6')}${resourceLink(base+'README.md','README de la práctica')}</div><img style="width:100%;border-radius:8px;border:1px solid var(--line);margin-top:8px" src="${base}Analisis y Capturas/Captura Reporte Performance.png" alt="Captura del reporte de rendimiento"></section></div>`;
}
async function renderContactsExercise(item) {
  editingContactId = null;
  wizardStep = 0;
  wizardData = { nombre: '', apellido: '', telefono: '', correo: '', direccion: '' };
  contentArea.innerHTML = headerFor(item) + `
    <div class="content-card"><div class="section-heading"><div><span class="eyebrow">FORMULARIO MULTIPÁGINA</span><h2 id="form-mode-title">Registrar un contacto</h2></div><span class="order-note">Almacenamiento SQLite</span></div>
    <div class="wizard-progress" id="wizard-progress"><span class="done"></span><span></span><span></span></div>
    <form id="contact-wizard" novalidate><div id="wizard-fields"></div><p id="wizard-message" class="wizard-message" role="alert"></p><div class="wizard-actions"><button class="button button-secondary" id="wizard-cancel" type="button">Limpiar</button><div><button class="button button-secondary" id="wizard-back" type="button" hidden>Anterior</button> <button class="button button-primary" id="wizard-next" type="button">Siguiente →</button></div></div></form></div>
    <div class="content-card" style="margin-top:16px"><div class="section-heading"><div><span class="eyebrow">REGISTROS GUARDADOS</span><h2>Administrar contactos</h2></div><button class="button button-secondary" id="refresh-contacts" type="button">Actualizar</button></div><div id="contacts-table"><p class="empty-state">Cargando registros…</p></div></div>`;
  $('#contact-wizard').addEventListener('submit', event => event.preventDefault());
  $('#wizard-next').addEventListener('click', nextWizardStep);
  $('#wizard-back').addEventListener('click', () => { if (wizardStep > 0) { wizardStep--; renderWizardStep(); } });
  $('#wizard-cancel').addEventListener('click', resetWizard);
  $('#refresh-contacts').addEventListener('click', loadContacts);
  $('#contacts-table').addEventListener('click', handleContactTableAction);
  renderWizardStep();
  await loadContacts();
}
function renderWizardStep() {
  const fields = $('#wizard-fields');
  const steps = [
    `<div class="wizard-step"><div class="field"><label for="nombre">Nombre</label><input id="nombre" name="nombre" maxlength="100" value="${escapeHTML(wizardData.nombre)}" required></div><div class="field"><label for="apellido">Apellido</label><input id="apellido" name="apellido" maxlength="100" value="${escapeHTML(wizardData.apellido)}" required></div></div>`,
    `<div class="wizard-step"><div class="field"><label for="telefono">Teléfono</label><input id="telefono" name="telefono" maxlength="30" value="${escapeHTML(wizardData.telefono)}" placeholder="809-000-0000" required></div><div class="field"><label for="correo">Correo electrónico</label><input id="correo" name="correo" type="email" maxlength="160" value="${escapeHTML(wizardData.correo)}" placeholder="correo@ejemplo.com" required></div></div>`,
    `<div class="wizard-step"><div class="field full"><label for="direccion">Dirección</label><textarea id="direccion" name="direccion" rows="3" maxlength="240" required>${escapeHTML(wizardData.direccion)}</textarea></div><div class="field full"><div class="report-box"><h3>Confirmación</h3><p>Revisa los datos. Al seleccionar “Guardar contacto”, se registrarán en la base de datos SQLite del proyecto.</p><div id="review-contact"></div></div></div></div>`
  ];
  fields.innerHTML = steps[wizardStep];
  $('#wizard-progress').innerHTML = [0,1,2].map(index => `<span class="${index <= wizardStep ? 'done' : ''}"></span>`).join('');
  $('#wizard-back').hidden = wizardStep === 0;
  $('#wizard-next').textContent = wizardStep === 2 ? (editingContactId ? 'Guardar cambios ✓' : 'Guardar contacto ✓') : 'Siguiente →';
  $('#wizard-message').textContent = '';
  if (wizardStep === 2) {
    $('#review-contact').innerHTML = `<p><b>${escapeHTML(wizardData.nombre)} ${escapeHTML(wizardData.apellido)}</b><br>${escapeHTML(wizardData.telefono)} · ${escapeHTML(wizardData.correo)}<br>${escapeHTML(wizardData.direccion)}</p>`;
  }
}
function captureWizardFields() {
  ['nombre','apellido','telefono','correo','direccion'].forEach(key => {
    const field = $(`#${key}`);
    if (field) wizardData[key] = field.value.trim();
  });
}
function validateWizardStep() {
  captureWizardFields();
  const requiredByStep = [['nombre','apellido'],['telefono','correo'],['direccion']][wizardStep];
  for (const field of requiredByStep) {
    if (!wizardData[field]) { $('#wizard-message').textContent = 'Completa los campos antes de continuar.'; $(`#${field}`)?.focus(); return false; }
  }
  if (wizardStep === 1 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(wizardData.correo)) { $('#wizard-message').textContent = 'Escribe un correo electrónico válido.'; $('#correo').focus(); return false; }
  return true;
}
async function nextWizardStep() {
  if (!validateWizardStep()) return;
  if (wizardStep < 2) { wizardStep++; renderWizardStep(); return; }
  const button = $('#wizard-next'); button.disabled = true;
  try {
    await api(editingContactId ? `/api/contactos/${editingContactId}` : '/api/contactos', { method: editingContactId ? 'PUT' : 'POST', body: JSON.stringify(wizardData) });
    notify(editingContactId ? 'Contacto actualizado.' : 'Contacto guardado en SQLite.');
    resetWizard();
    await loadContacts();
  } catch (error) { $('#wizard-message').textContent = error.message; }
  finally { if ($('#wizard-next')) $('#wizard-next').disabled = false; }
}
function resetWizard() {
  editingContactId = null;
  wizardStep = 0;
  wizardData = { nombre: '', apellido: '', telefono: '', correo: '', direccion: '' };
  $('#form-mode-title').textContent = 'Registrar un contacto';
  renderWizardStep();
}
async function loadContacts() {
  const list = await api('/api/contactos');
  const container = $('#contacts-table');
  if (!list.length) { container.innerHTML = '<p class="empty-state">Todavía no hay contactos registrados. Utiliza el formulario para agregar el primero.</p>'; return; }
  container.innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>Nombre</th><th>Teléfono</th><th>Correo</th><th>Dirección</th><th>Acciones</th></tr></thead><tbody>${list.map(contact => `<tr><td>${contact.id}</td><td>${escapeHTML(contact.nombre)} ${escapeHTML(contact.apellido)}</td><td>${escapeHTML(contact.telefono)}</td><td>${escapeHTML(contact.correo)}</td><td>${escapeHTML(contact.direccion)}</td><td><div class="table-actions"><button class="mini-button" data-action="edit" data-id="${contact.id}">Editar</button><button class="mini-button delete" data-action="delete" data-id="${contact.id}">Borrar</button></div></td></tr>`).join('')}</tbody></table></div>`;
}
async function handleContactTableAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = Number(button.dataset.id);
  if (button.dataset.action === 'delete') {
    if (!confirm('¿Seguro que deseas borrar este contacto?')) return;
    try { await api(`/api/contactos/${id}`, { method: 'DELETE' }); notify('Registro eliminado.'); await loadContacts(); }
    catch (error) { notify(error.message); }
  } else {
    try {
      const list = await api('/api/contactos');
      const contact = list.find(item => item.id === id);
      if (!contact) return;
      editingContactId = id;
      wizardData = { nombre: contact.nombre, apellido: contact.apellido, telefono: contact.telefono, correo: contact.correo, direccion: contact.direccion };
      wizardStep = 0;
      $('#form-mode-title').textContent = `Editar contacto #${id}`;
      renderWizardStep();
      $('#contact-wizard').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (error) { notify(error.message); }
  }
}
function renderCedula(item) {
  contentArea.innerHTML = headerFor(item) + `<div class="content-card"><span class="eyebrow">VALIDACIÓN DE IDENTIDAD</span><h2>Validar cédula dominicana</h2><p style="font-size:12px;color:var(--muted);line-height:1.6">Introduce los 11 dígitos de una cédula dominicana. Se aplica el mismo algoritmo módulo 10 implementado en el ejercicio original de C#.</p><form id="cedula-form" class="validator-form"><input id="cedula-input" inputmode="numeric" maxlength="13" placeholder="000-0000000-0" aria-label="Número de cédula" required><button class="button button-primary" type="submit">Validar cédula →</button></form><div id="cedula-result" aria-live="polite"></div><div class="resource-actions" style="margin-top:20px">${resourceLink('/originales/Servicio Web Para Validar La Cédula De Identidad Y Electoral/README.md Servicio Web','README original')}${resourceLink('/originales/Servicio Web Para Validar La Cédula De Identidad Y Electoral/ValidadorCedulaRD/Services/CedulaValidator.cs','Código original C#')}</div></div>`;
  $('#cedula-form').addEventListener('submit', async event => {
    event.preventDefault();
    const resultBox = $('#cedula-result');
    resultBox.innerHTML = '<p class="empty-state">Validando…</p>';
    try {
      const result = await api('/api/cedula/validar', { method: 'POST', body: JSON.stringify({ cedula: $('#cedula-input').value }) });
      resultBox.innerHTML = `<div class="validator-result ${result.valida ? 'success' : 'error'}">${escapeHTML(result.mensaje)}</div>`;
    } catch (error) { resultBox.innerHTML = `<div class="validator-result error">${escapeHTML(error.message)}</div>`; }
  });
}
function renderChatbot(item) {
  contentArea.innerHTML = headerFor(item) + `<div class="resource-actions">${resourceLink('/originales/chatbot-estatuto-uasd/documentos/estatuto-organico-uasd.pdf','Consultar Estatuto Orgánico fuente')}${resourceLink('/originales/chatbot-estatuto-uasd/DOCUMENTACION_TECNICA.md','Documentación técnica')}</div><div class="content-card"><iframe class="chatbot-frame" src="/chatbot/index.html" title="Chatbot del Estatuto Orgánico UASD" loading="lazy"></iframe></div><p class="muted-note">El chatbot conserva el buscador documental y el generador original. Para generar respuestas con IA, Ollama debe estar instalado y accesible desde el servidor. Si el modelo no está disponible, el chatbot puede mostrar un error de conexión.</p>`;
}
function closeSidebar() { $('#sidebar').classList.remove('open'); $('#sidebar-backdrop').classList.remove('show'); }
$('#open-sidebar').addEventListener('click', () => { $('#sidebar').classList.add('open'); $('#sidebar-backdrop').classList.add('show'); });
$('#close-sidebar').addEventListener('click', closeSidebar);
$('#sidebar-backdrop').addEventListener('click', closeSidebar);

(async function init() {
  try {
    const state = await fetch('/api/session', { credentials: 'same-origin' }).then(response => response.json());
    if (state.autenticado) await showApp(state.usuario);
  } catch (_) {}
})();
