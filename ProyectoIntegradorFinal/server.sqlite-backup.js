const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const PRIVATE = path.join(ROOT, 'private');
const DB_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
fs.mkdirSync(DB_DIR, { recursive: true });

function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, '$2');
  }
}
loadEnv();

const PORT = Number(process.env.PORT || 3000);
const DB = new DatabaseSync(path.join(DB_DIR, 'integrador.sqlite'));
DB.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario TEXT NOT NULL UNIQUE,
    salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    rol TEXT NOT NULL DEFAULT 'profesor',
    creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sesiones (
    token TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    expira_en INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS contactos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    apellido TEXT NOT NULL,
    telefono TEXT NOT NULL,
    correo TEXT NOT NULL,
    direccion TEXT NOT NULL,
    creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}
function verifyPassword(password, salt, expected) {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const target = Buffer.from(expected, 'hex');
  return actual.length === target.length && crypto.timingSafeEqual(actual, target);
}
const adminUser = process.env.ADMIN_USER || 'profesor';
const adminPassword = process.env.ADMIN_PASSWORD || 'CambiaEstaClaveAntesDePublicar2026!';
const examplePasswords = new Set([
  'CambiaEstaClaveAntesDePublicar2026!',
  'change-this-password',
  'change-this-password-before-running-locally',
  'replace-with-a-strong-private-password'
]);
const exampleSecrets = new Set([
  'replace-with-a-long-random-private-secret',
  'replace-with-a-random-secret-of-at-least-32-characters'
]);
if (process.env.NODE_ENV === 'production' && (
  examplePasswords.has(adminPassword) || adminPassword.length < 14 ||
  !process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32 ||
  exampleSecrets.has(process.env.SESSION_SECRET)
)) {
  throw new Error('En producción debes configurar una ADMIN_PASSWORD privada de al menos 14 caracteres y un SESSION_SECRET privado de al menos 32 caracteres.');
}
if (!DB.prepare('SELECT id FROM usuarios WHERE usuario = ?').get(adminUser)) {
  const salt = crypto.randomBytes(16).toString('hex');
  DB.prepare('INSERT INTO usuarios (usuario, salt, password_hash, rol) VALUES (?, ?, ?, ?)')
    .run(adminUser, salt, hashPassword(adminPassword, salt), 'profesor');
  console.log(`Cuenta inicial creada para: ${adminUser}`);
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.feature': 'text/plain; charset=utf-8',
  '.cs': 'text/plain; charset=utf-8', '.java': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
  '.yml': 'text/plain; charset=utf-8', '.yaml': 'text/plain; charset=utf-8'
};
const loginAttempts = new Map();
const SESSION_MS = 8 * 60 * 60 * 1000;

function send(res, status, data, headers = {}) {
  const body = typeof data === 'string' ? data : JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': typeof data === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}
function readBody(req, limit = 100 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > limit) { reject(new Error('El contenido enviado es demasiado grande.')); req.destroy(); }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); } catch (_) { reject(new Error('El formato JSON enviado no es válido.')); }
    });
    req.on('error', reject);
  });
}
function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const index = part.indexOf('=');
    return index < 0 ? [part, ''] : [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
  }));
}
function getSession(req) {
  const token = parseCookies(req.headers.cookie || '')['integrador.sid'];
  if (!token) return null;
  const row = DB.prepare(`SELECT s.token, u.id, u.usuario, u.rol FROM sesiones s JOIN usuarios u ON u.id=s.usuario_id WHERE s.token=? AND s.expira_en>?`).get(token, Date.now());
  if (!row) return null;
  return { token, user: { id: row.id, usuario: row.usuario, rol: row.rol } };
}
function cookieHeader(token, maxAge) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `integrador.sid=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}
function requireSession(session, res) {
  if (session) return true;
  send(res, 401, { error: 'Debes iniciar sesión para continuar.' });
  return false;
}
function cleanContact(body) {
  const fields = ['nombre', 'apellido', 'telefono', 'correo', 'direccion'];
  const value = Object.fromEntries(fields.map(key => [key, String(body?.[key] || '').trim()]));
  if (fields.some(key => !value[key])) return { error: 'Completa todos los campos del formulario.' };
  if (value.nombre.length > 100 || value.apellido.length > 100 || value.telefono.length > 30 || value.correo.length > 160 || value.direccion.length > 240) return { error: 'Uno o más campos superan la longitud permitida.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.correo)) return { error: 'Escribe un correo electrónico válido.' };
  return { value };
}
const { validarCedula } = require('./lib/cedula');

async function handleAPI(req, res, url, session) {
  const pathname = url.pathname;
  if (req.method === 'POST' && pathname === '/api/login') {
    const ip = req.socket.remoteAddress || 'unknown';
    const attempt = loginAttempts.get(ip) || { count: 0, reset: Date.now() + 15 * 60 * 1000 };
    if (Date.now() > attempt.reset) { attempt.count = 0; attempt.reset = Date.now() + 15 * 60 * 1000; }
    if (attempt.count >= 12) return send(res, 429, { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' });
    const body = await readBody(req);
    const username = String(body.usuario || '').trim();
    const password = String(body.password || '');
    if (!username || !password || username.length > 80 || password.length > 200) return send(res, 400, { error: 'Escribe el usuario y la contraseña.' });
    const user = DB.prepare('SELECT id, usuario, salt, password_hash, rol FROM usuarios WHERE usuario=?').get(username);
    if (!user || !verifyPassword(password, user.salt, user.password_hash)) {
      attempt.count++; loginAttempts.set(ip, attempt);
      return send(res, 401, { error: 'Usuario o contraseña incorrectos.' });
    }
    loginAttempts.delete(ip);
    const token = crypto.randomBytes(32).toString('hex');
    DB.prepare('INSERT INTO sesiones (token, usuario_id, expira_en) VALUES (?, ?, ?)').run(token, user.id, Date.now() + SESSION_MS);
    return send(res, 200, { ok: true, usuario: user.usuario, rol: user.rol }, { 'Set-Cookie': cookieHeader(token, SESSION_MS / 1000) });
  }
  if (req.method === 'GET' && pathname === '/api/session') return send(res, 200, { autenticado: Boolean(session), usuario: session?.user?.usuario || null });
  if (req.method === 'GET' && pathname === '/health') return send(res, 200, { status: 'ok', app: 'Laboratorio de Lenguaje de Programación III' });
  if (req.method === 'POST' && pathname === '/api/logout') {
    if (session) DB.prepare('DELETE FROM sesiones WHERE token=?').run(session.token);
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader('', 0) });
  }
  if (!requireSession(session, res)) return;
  if (req.method === 'GET' && pathname === '/api/menu') {
    const menu = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'data', 'menu.json'), 'utf8'));
    return send(res, 200, menu);
  }
  if (req.method === 'GET' && pathname === '/api/contactos') return send(res, 200, DB.prepare('SELECT * FROM contactos ORDER BY id DESC').all());
  if (req.method === 'POST' && pathname === '/api/contactos') {
    const result = cleanContact(await readBody(req));
    if (result.error) return send(res, 400, { error: result.error });
    const info = DB.prepare('INSERT INTO contactos (nombre, apellido, telefono, correo, direccion) VALUES (@nombre,@apellido,@telefono,@correo,@direccion)').run(result.value);
    return send(res, 201, DB.prepare('SELECT * FROM contactos WHERE id=?').get(Number(info.lastInsertRowid)));
  }
  const contactMatch = pathname.match(/^\/api\/contactos\/(\d+)$/);
  if (contactMatch && req.method === 'PUT') {
    const id = Number(contactMatch[1]);
    const result = cleanContact(await readBody(req));
    if (result.error) return send(res, 400, { error: result.error });
    const info = DB.prepare('UPDATE contactos SET nombre=@nombre, apellido=@apellido, telefono=@telefono, correo=@correo, direccion=@direccion, actualizado_en=CURRENT_TIMESTAMP WHERE id=@id').run({ ...result.value, id });
    if (!info.changes) return send(res, 404, { error: 'No se encontró el registro.' });
    return send(res, 200, DB.prepare('SELECT * FROM contactos WHERE id=?').get(id));
  }
  if (contactMatch && req.method === 'DELETE') {
    const info = DB.prepare('DELETE FROM contactos WHERE id=?').run(Number(contactMatch[1]));
    if (!info.changes) return send(res, 404, { error: 'No se encontró el registro.' });
    return send(res, 200, { ok: true });
  }
  if (req.method === 'POST' && pathname === '/api/cedula/validar') {
    const body = await readBody(req);
    const cedula = String(body.cedula || '').trim();
    const result = validarCedula(cedula);
    if (result === null) return send(res, 400, { valida: false, mensaje: 'La cédula debe contener exactamente 11 dígitos.' });
    return send(res, 200, { cedula, valida: result, mensaje: result ? 'La cédula cumple el algoritmo módulo 10.' : 'La cédula no cumple el algoritmo módulo 10.' });
  }
  if (req.method === 'GET' && pathname === '/api/chatbot/estado') return send(res, 200, { estado: 'disponible', motor: process.env.OLLAMA_MODEL || 'qwen2.5:1.5b', nota: 'La generación requiere que Ollama esté accesible desde el servidor.' });
  if (req.method === 'POST' && pathname === '/api/chat') {
    const body = await readBody(req);
    const pregunta = body.pregunta;
    if (typeof pregunta !== 'string' || !pregunta.trim() || pregunta.trim().length > 1000) return send(res, 400, { error: 'La pregunta es obligatoria y debe tener entre 1 y 1000 caracteres.' });
    const historial = Array.isArray(body.historial) ? body.historial.filter(m => m && ['user','assistant'].includes(m.role || m.rol) && typeof (m.content ?? m.contenido) === 'string').slice(-8).map(m => ({ role: m.role || m.rol, content: String(m.content ?? m.contenido).replace(/\s+/g,' ').trim().slice(0,2000) })) : [];
    try {
      const { generarRespuesta } = require(path.join(PRIVATE, 'chatbot', 'services', 'generadorRespuesta'));
      const result = await generarRespuesta(pregunta.trim(), historial);
      if (!result || typeof result.respuesta !== 'string') return send(res, 500, { error: 'No se pudo generar una respuesta.' });
      const fuentes = Array.isArray(result.fuentes) ? result.fuentes.filter(page => Number.isInteger(page) && page > 0) : [];
      return send(res, 200, { respuesta: result.respuesta, fuentes });
    } catch (error) {
      console.error('Error del chatbot:', error.message);
      return send(res, 503, { error: 'No fue posible procesar la pregunta. Verifica que Ollama esté activo y que el modelo esté instalado.' });
    }
  }
  return send(res, 404, { error: 'La ruta solicitada no existe.' });
}

function serveStatic(req, res, pathname, session) {
  let base;
  let relative;
  if (pathname === '/' || pathname.startsWith('/css/') || pathname.startsWith('/js/') || pathname.startsWith('/data/')) {
    base = PUBLIC;
    relative = pathname === '/' ? 'index.html' : pathname.slice(1);
  } else if (pathname.startsWith('/originales/')) {
    if (!requireSession(session, res)) return;
    base = path.join(PRIVATE, 'originales');
    relative = pathname.slice('/originales/'.length);
  } else if (pathname.startsWith('/chatbot/')) {
    if (!requireSession(session, res)) return;
    base = path.join(PRIVATE, 'chatbot');
    relative = pathname.slice('/chatbot/'.length);
  } else {
    return send(res, 404, 'No encontrado');
  }
  let decoded;
  try { decoded = decodeURIComponent(relative); } catch (_) { return send(res, 400, 'Ruta inválida'); }
  const filePath = path.resolve(base, decoded);
  if (!filePath.startsWith(path.resolve(base) + path.sep) && filePath !== path.resolve(base, 'index.html')) return send(res, 403, 'Acceso denegado');
  if (filePath.split(path.sep).some(part => part.startsWith('.'))) return send(res, 403, 'Acceso denegado');
  fs.readFile(filePath, (error, content) => {
    if (error) return send(res, error.code === 'ENOENT' ? 404 : 500, error.code === 'ENOENT' ? 'Archivo no encontrado' : 'Error del servidor');
    const ext = path.extname(filePath).toLowerCase();
    const headers = { 'Content-Type': mimeTypes[ext] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=300' };
    res.writeHead(200, headers);
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, `http://${req.headers.host || 'localhost'}`); } catch (_) { return send(res, 400, 'Solicitud inválida'); }
  const session = getSession(req);
  try {
    if (url.pathname.startsWith('/api/') || url.pathname === '/health') return await handleAPI(req, res, url, session);
    return serveStatic(req, res, url.pathname, session);
  } catch (error) {
    console.error('Error del servidor:', error.message);
    if (!res.headersSent) send(res, 500, { error: error.message || 'Ocurrió un error interno.' });
  }
});
server.listen(PORT, '0.0.0.0', () => {
  console.log('Proyecto Integrador - Laboratorio de Lenguaje de Programación III');
  console.log(`Servidor disponible en http://localhost:${PORT}`);
  console.log(`Usuario inicial: ${adminUser}`);
  console.log('Configura ADMIN_PASSWORD y SESSION_SECRET antes de publicar.');
  console.log('Requiere Node.js 22.5 o superior (SQLite integrado).');
});
