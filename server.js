'use strict';

/* =============================================================
   ParkSalud Chile — Servidor (Express)
   - Sesiones firmadas (HMAC) para usuarios y administrador
   - Contraseñas con hash (scrypt); migra claves antiguas en texto plano
   - Escritura atómica de la base de datos
   - Límite de intentos en login / códigos OTP
   ============================================================= */

const express = require('express');
const { buildReport } = require('./report');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { INITIAL_LOCATIONS, INITIAL_WAITLIST } = require('./seed');

const app = express();
const PORT = process.env.PORT || 3000;
// En Render, apunta DATA_DIR al disco persistente (ej: /var/data) para no perder usuarios y reservas.
const DATA_DIR = process.env.DATA_DIR || __dirname;
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch { /* ya existe */ }
const DB_FILE = path.join(DATA_DIR, 'database.json');
const GMAIL_CFG_FILE = path.join(DATA_DIR, 'gmail_config.json');
const SECRET_FILE = path.join(DATA_DIR, '.session_secret');

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'parksalud2026';
const USER_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000;
const WAIT_MIN_PER_PERSON = 6;

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '50kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
  next();
});

app.use(express.static(path.join(__dirname, 'public'), {
  etag: true,
  setHeaders(res, file) {
    if (/sw\.js$|\.html$|manifest\.webmanifest$/.test(file)) {
      res.setHeader('Cache-Control', 'no-cache');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }
}));

/* ---------------- Utilidades ---------------- */

const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const nowStamp = () => {
  const d = new Date();
  return d.toLocaleDateString('es-CL') + ' ' + d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
};
const nowTime = () => new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const lower = (s) => String(s || '').trim().toLowerCase();
const cleanPlate = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 8);

/* ---------------- Contraseñas ---------------- */

function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(plain, stored) {
  if (!stored) return false;
  if (!stored.startsWith('scrypt$')) {
    // Clave antigua en texto plano (se migra al iniciar sesión)
    const a = Buffer.from(String(plain));
    const b = Buffer.from(String(stored));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const [, salt, hash] = stored.split('$');
  const test = crypto.scryptSync(String(plain), salt, 64);
  const real = Buffer.from(hash, 'hex');
  return test.length === real.length && crypto.timingSafeEqual(test, real);
}

/* ---------------- Sesiones firmadas ---------------- */

function getSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  try {
    if (fs.existsSync(SECRET_FILE)) return fs.readFileSync(SECRET_FILE, 'utf8').trim();
    const s = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(SECRET_FILE, s, { mode: 0o600 });
    return s;
  } catch {
    return crypto.randomBytes(48).toString('hex');
  }
}
const SECRET = getSecret();

function signToken(payload, ttlMs) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlMs })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function readToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig || '');
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

function bearer(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : '';
}

function requireUser(req, res, next) {
  const data = readToken(bearer(req));
  if (!data || data.role !== 'user') {
    return res.status(401).json({ ok: false, code: 'AUTH', error: 'Tu sesión expiró. Inicia sesión nuevamente.' });
  }
  const db = loadDB();
  const user = db.users.find((u) => lower(u.email) === lower(data.email));
  if (!user) {
    return res.status(401).json({ ok: false, code: 'AUTH', error: 'Tu sesión expiró. Inicia sesión nuevamente.' });
  }
  req.db = db;
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  const data = readToken(bearer(req));
  if (!data || data.role !== 'admin') {
    return res.status(401).json({ ok: false, code: 'AUTH', error: 'Sesión de administrador expirada.' });
  }
  next();
}

/* ---------------- Límite de intentos ---------------- */

const attempts = new Map();
function tooMany(key, max, windowMs) {
  const now = Date.now();
  const rec = attempts.get(key) || { n: 0, reset: now + windowMs };
  if (now > rec.reset) { rec.n = 0; rec.reset = now + windowMs; }
  rec.n += 1;
  attempts.set(key, rec);
  return rec.n > max;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of attempts) if (now > v.reset) attempts.delete(k);
}, 10 * 60 * 1000).unref();

const limiter = (name, max, windowMs) => (req, res, next) => {
  if (tooMany(`${name}:${req.ip}`, max, windowMs)) {
    return res.status(429).json({ ok: false, error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' });
  }
  next();
};

/* ---------------- Base de datos (archivo JSON) ---------------- */

function saveDB(data) {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    const initial = {
      locations: INITIAL_LOCATIONS,
      users: [{
        name: 'Carlos Muñoz',
        email: 'carlos.munoz@gmail.com',
        phone: '+56 9 8765 4321',
        plate: 'KLPX-45',
        pass: hashPassword('1234'),
        registeredAt: '05/12/2026 10:15'
      }],
      bookings: [{
        id: 'BK-1001',
        timestamp: '07/12/2026 09:30',
        userName: 'Carlos Muñoz',
        userEmail: 'carlos.munoz@gmail.com',
        plate: 'KLPX-45',
        region: 'Región Metropolitana',
        city: 'Providencia',
        centerId: 'rm-prov-salvador',
        centerName: 'Hospital del Salvador',
        slotId: 'A-04',
        type: 'Reserva',
        active: true
      }],
      waitlist: INITIAL_WAITLIST
    };
    saveDB(initial);
    return initial;
  }
  const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  if (!Array.isArray(parsed.waitlist)) {
    parsed.waitlist = INITIAL_WAITLIST;
    saveDB(parsed);
  }
  return parsed;
}

function findCenter(db, centerId) {
  for (const [region, cities] of Object.entries(db.locations)) {
    for (const [city, centers] of Object.entries(cities)) {
      const center = centers.find((c) => c.id === centerId);
      if (center) return { region, city, center };
    }
  }
  return null;
}

/* ---------------- Correo ---------------- */

function loadGmailConfig() {
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASS) {
    return { user: process.env.GMAIL_USER.trim(), appPass: process.env.GMAIL_APP_PASS.replace(/\s+/g, '') };
  }
  if (fs.existsSync(GMAIL_CFG_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(GMAIL_CFG_FILE, 'utf8'));
      return { user: (parsed.user || '').trim(), appPass: (parsed.appPass || '').replace(/\s+/g, '') };
    } catch { /* archivo dañado */ }
  }
  return { user: '', appPass: '' };
}

let cachedTransport = { key: '', transporter: null };
function getTransporter(cfg) {
  const key = `${cfg.user}|${cfg.appPass}`;
  if (cachedTransport.key !== key) {
    cachedTransport = {
      key,
      transporter: nodemailer.createTransport({
        host: 'smtp.gmail.com', port: 465, secure: true,
        auth: { user: cfg.user, pass: cfg.appPass }
      })
    };
  }
  return cachedTransport.transporter;
}

function emailProvider() {
  if (process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL) return 'brevo';
  const g = loadGmailConfig();
  if (g.user && g.appPass) return 'gmail';
  return null;
}

async function sendRealEmail(toEmail, subject, htmlContent) {
  const provider = emailProvider();

  if (provider === 'brevo') {
    try {
      const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': process.env.BREVO_API_KEY.trim(), 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: process.env.BREVO_SENDER_NAME || 'ParkSalud Chile', email: process.env.BREVO_SENDER_EMAIL.trim() },
          to: [{ email: toEmail }],
          subject,
          htmlContent
        })
      });
      if (!resp.ok) {
        const detail = await resp.text().catch(() => '');
        console.error(`Brevo rechazó el envío (${resp.status}): ${detail}`);
        return { sentReal: false, error: 'No se pudo enviar el correo. Revisa la clave de Brevo y que el remitente esté verificado.' };
      }
      return { sentReal: true };
    } catch (err) {
      console.error('Error conectando con Brevo:', err.message);
      return { sentReal: false, error: 'No se pudo conectar con el servicio de correo. Inténtalo de nuevo.' };
    }
  }

  if (provider === 'gmail') {
    const cfg = loadGmailConfig();
    try {
      await getTransporter(cfg).sendMail({ from: `"ParkSalud Chile" <${cfg.user}>`, to: toEmail, subject, html: htmlContent });
      return { sentReal: true };
    } catch (err) {
      console.error('Error enviando correo SMTP:', err.message);
      return { sentReal: false, error: 'Google rechazó el envío. Revisa el correo remitente y la clave de 16 letras.' };
    }
  }

  console.log(`[CORREO NO CONFIGURADO] Para: ${toEmail} | Asunto: ${subject}`);
  return { sentReal: false, error: 'El envío de correos aún no está configurado en el servidor.' };
}

const mailShell = (title, color, inner) => `
  <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #e2e8f0;border-radius:14px;padding:26px;color:#0f172a">
    <h2 style="color:${color};margin:0 0 14px">${title}</h2>
    ${inner}
    <p style="font-size:12px;color:#64748b;margin-top:22px">ParkSalud Chile · Estacionamientos para centros de salud</p>
  </div>`;

/* ---------------- Fila de espera ---------------- */

function sortWaitlistForCenter(list) {
  // Preferente primero; dentro de cada grupo se respeta el orden de llegada.
  const pri = list.filter((w) => w.priority === 'accesible');
  const gen = list.filter((w) => w.priority !== 'accesible');
  return [...pri, ...gen];
}

function decorateQueue(list) {
  return sortWaitlistForCenter(list).map((item, idx) => ({
    ...item,
    position: idx + 1,
    peopleAhead: idx,
    estimatedWaitMin: (idx + 1) * WAIT_MIN_PER_PERSON
  }));
}

/* ---------------- API pública ---------------- */

app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

app.get('/api/locations', (req, res) => {
  res.json(loadDB().locations);
});

app.get('/api/waitlist/:centerId', (req, res) => {
  const db = loadDB();
  const tokenData = readToken(bearer(req));
  const myEmail = tokenData && tokenData.role === 'user' ? lower(tokenData.email) : '';

  const ordered = decorateQueue(db.waitlist.filter((w) => w.centerId === req.params.centerId));
  const myEntry = myEmail ? ordered.find((i) => lower(i.userEmail) === myEmail) || null : null;

  // Por privacidad, solo el dueño ve su correo; los demás datos salen enmascarados en el cliente.
  const queue = ordered.map(({ userEmail, ...rest }) => ({
    ...rest,
    isMe: myEmail && lower(userEmail) === myEmail,
    userName: myEmail && lower(userEmail) === myEmail ? rest.userName : maskName(rest.userName),
    plate: myEmail && lower(userEmail) === myEmail ? rest.plate : maskPlate(rest.plate)
  }));

  // Cola de este usuario aunque esté en otro recinto
  const myAnyEntry = myEmail ? db.waitlist.find((w) => lower(w.userEmail) === myEmail) || null : null;

  res.json({
    ok: true,
    totalWaiting: ordered.length,
    queue,
    myEntry: myEntry ? { ...myEntry } : null,
    myOtherCenter: myAnyEntry && !myEntry ? { centerName: myAnyEntry.centerName, centerId: myAnyEntry.centerId } : null
  });
});

function maskName(fullName) {
  const parts = String(fullName || 'Conductor').trim().split(/\s+/);
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[1][0]}.`;
}
function maskPlate(plate) {
  const p = String(plate || 'XXXX-00').toUpperCase();
  return p.length >= 6 ? p.slice(0, 4) + '-**' : p;
}

/* ---------------- Autenticación ---------------- */

const pendingOtps = new Map();

app.post('/api/auth/register-request', limiter('reg', 8, 15 * 60 * 1000), async (req, res) => {
  try {
    const name = String(req.body.name || '').trim().slice(0, 80);
    const email = lower(req.body.email);
    const phone = String(req.body.phone || '').trim().slice(0, 25);
    const plate = cleanPlate(req.body.plate);
    const pass = String(req.body.pass || '');

    if (!name || !email || !plate || !pass) {
      return res.status(400).json({ ok: false, error: 'Completa todos los campos obligatorios.' });
    }
    if (!isEmail(email)) return res.status(400).json({ ok: false, error: 'Escribe un correo electrónico válido.' });
    if (pass.length < 4) return res.status(400).json({ ok: false, error: 'La contraseña debe tener al menos 4 caracteres.' });

    const db = loadDB();
    if (db.users.some((u) => lower(u.email) === email)) {
      return res.status(400).json({ ok: false, error: 'Este correo ya está registrado. Inicia sesión.' });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    pendingOtps.set(email, {
      code,
      tries: 0,
      expiresAt: Date.now() + 10 * 60 * 1000,
      userData: { name, email, phone, plate, pass: hashPassword(pass) }
    });

    const html = mailShell('🏥 ParkSalud Chile', '#0b5ed7', `
      <p>Hola <strong>${esc(name)}</strong>,</p>
      <p>Usa este código para completar tu registro:</p>
      <div style="background:#eff6ff;border:2px dashed #0b5ed7;border-radius:10px;padding:16px;text-align:center;font-size:30px;font-weight:bold;letter-spacing:8px;color:#084298;margin:18px 0">${code}</div>
      <p style="font-size:13px;color:#64748b">Este código vence en 10 minutos. Si no fuiste tú, ignora este mensaje.</p>`);

    const mailRes = await sendRealEmail(email, `${code} es tu código de registro - ParkSalud`, html);
    if (!mailRes.sentReal) {
      pendingOtps.delete(email);
      return res.status(400).json({ ok: false, error: mailRes.error });
    }
    res.json({ ok: true, message: `Enviamos un código a ${email}. Revisa tu bandeja (y spam).` });
  } catch (err) {
    console.error('Error enviando OTP:', err);
    res.status(500).json({ ok: false, error: 'Error interno al enviar el correo.' });
  }
});

app.post('/api/auth/register-verify', limiter('verify', 20, 15 * 60 * 1000), (req, res) => {
  try {
    const email = lower(req.body.email);
    const code = String(req.body.code || '').trim();
    const record = pendingOtps.get(email);

    if (!record) return res.status(400).json({ ok: false, error: 'No hay registro pendiente o el código expiró.' });
    if (Date.now() > record.expiresAt) {
      pendingOtps.delete(email);
      return res.status(400).json({ ok: false, error: 'El código venció. Solicita uno nuevo.' });
    }
    record.tries += 1;
    if (record.tries > 5) {
      pendingOtps.delete(email);
      return res.status(400).json({ ok: false, error: 'Demasiados intentos. Solicita un código nuevo.' });
    }
    if (record.code !== code) {
      return res.status(400).json({ ok: false, error: 'Código incorrecto. Revisa el correo e inténtalo de nuevo.' });
    }

    const db = loadDB();
    if (db.users.some((u) => lower(u.email) === email)) {
      pendingOtps.delete(email);
      return res.status(400).json({ ok: false, error: 'Este correo ya está registrado. Inicia sesión.' });
    }
    const newUser = { ...record.userData, registeredAt: nowStamp() };
    db.users.push(newUser);
    saveDB(db);
    pendingOtps.delete(email);

    sendRealEmail(newUser.email, '¡Bienvenido/a a ParkSalud!', mailShell('✅ Tu cuenta está activa', '#15803d', `
      <p>Hola <strong>${esc(newUser.name)}</strong>, verificamos tu correo correctamente.</p>
      <ul><li><strong>Correo:</strong> ${esc(newUser.email)}</li><li><strong>Patente:</strong> ${esc(newUser.plate)}</li></ul>`)).catch(() => {});

    const { pass, ...safeUser } = newUser;
    res.json({ ok: true, user: safeUser, token: signToken({ role: 'user', email: newUser.email }, USER_SESSION_MS) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Error verificando el código.' });
  }
});

app.post('/api/auth/login', limiter('login', 15, 15 * 60 * 1000), (req, res) => {
  const email = lower(req.body.email);
  const pass = String(req.body.pass || '');
  const db = loadDB();
  const found = db.users.find((u) => lower(u.email) === email);

  if (!found || !verifyPassword(pass, found.pass)) {
    return res.status(401).json({ ok: false, error: 'Correo o contraseña incorrectos.' });
  }

  if (!String(found.pass).startsWith('scrypt$')) {
    found.pass = hashPassword(pass);   // migra claves antiguas
    saveDB(db);
  }

  sendRealEmail(found.email, 'Aviso de acceso a tu cuenta ParkSalud', mailShell('Nuevo acceso', '#0b5ed7', `
    <p>Hola <strong>${esc(found.name)}</strong>, ingresaste a tu cuenta el ${nowStamp()} (patente ${esc(found.plate)}).</p>
    <p style="font-size:13px;color:#64748b">Si no fuiste tú, cambia tu contraseña.</p>`)).catch(() => {});

  const { pass: _p, ...safeUser } = found;
  res.json({ ok: true, user: safeUser, token: signToken({ role: 'user', email: found.email }, USER_SESSION_MS) });
});

app.get('/api/auth/me', requireUser, (req, res) => {
  const { pass, ...safeUser } = req.user;
  res.json({ ok: true, user: safeUser });
});

/* ---------------- Reservas ---------------- */

app.get('/api/bookings/me', requireUser, (req, res) => {
  const email = lower(req.user.email);
  const active = req.db.bookings.find((b) => lower(b.userEmail) === email && b.active) || null;
  const history = req.db.bookings.filter((b) => lower(b.userEmail) === email && !b.active).slice(0, 8);
  res.json({ ok: true, active, history });
});

app.post('/api/bookings', requireUser, (req, res) => {
  const { centerId, slotId } = req.body;
  const modality = req.body.modality === 'Reserva' ? 'Reserva' : 'Ocupado Ahora';
  const db = req.db;
  const user = req.user;

  if (db.bookings.some((b) => lower(b.userEmail) === lower(user.email) && b.active)) {
    return res.status(400).json({ ok: false, error: 'Ya tienes un espacio activo. Libéralo antes de tomar otro.' });
  }
  const found = findCenter(db, centerId);
  if (!found) return res.status(404).json({ ok: false, error: 'Centro de salud no encontrado.' });

  const { region, city, center } = found;
  const slot = center.slots.find((s) => s.id === slotId);
  if (!slot || slot.estado !== 'libre') {
    return res.status(409).json({ ok: false, error: 'Alguien tomó este espacio hace un instante. Elige otro.', locations: db.locations });
  }

  slot.estado = modality === 'Reserva' ? 'reservado' : 'ocupado';
  const booking = {
    id: 'BK-' + crypto.randomInt(1000, 10000),
    timestamp: nowStamp(),
    userName: user.name,
    userEmail: user.email,
    plate: user.plate,
    region, city,
    centerId: center.id,
    centerName: center.nombre,
    slotId: slot.id,
    type: modality,
    active: true
  };

  db.waitlist = db.waitlist.filter((w) => lower(w.userEmail) !== lower(user.email));
  db.bookings.unshift(booking);
  saveDB(db);

  sendRealEmail(user.email, `Comprobante ParkSalud: espacio ${slot.id} (${modality})`, mailShell('🎫 Comprobante', '#0b5ed7', `
    <p>Hola <strong>${esc(user.name)}</strong>, confirmamos tu <strong>${esc(modality)}</strong>:</p>
    <ul>
      <li><strong>Espacio:</strong> ${esc(slot.id)}</li>
      <li><strong>Recinto:</strong> ${esc(center.nombre)} (${esc(city)}, ${esc(region)})</li>
      <li><strong>Ubicación:</strong> ${esc(slot.indicacion)}</li>
      <li><strong>Patente:</strong> ${esc(user.plate)}</li>
    </ul>`)).catch(() => {});

  res.json({ ok: true, booking, locations: db.locations });
});

app.post('/api/bookings/release', (req, res) => {
  const tokenData = readToken(bearer(req));
  if (!tokenData) return res.status(401).json({ ok: false, code: 'AUTH', error: 'Tu sesión expiró. Inicia sesión nuevamente.' });

  const db = loadDB();
  const booking = db.bookings.find((b) => b.id === req.body.bookingId);
  if (!booking) return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
  if (tokenData.role !== 'admin' && lower(tokenData.email) !== lower(booking.userEmail)) {
    return res.status(403).json({ ok: false, error: 'Este registro pertenece a otra persona.' });
  }
  if (!booking.active) return res.json({ ok: true, locations: db.locations, promotedUser: null });

  booking.active = false;
  const found = findCenter(db, booking.centerId);
  if (found) {
    const s = found.center.slots.find((x) => x.id === booking.slotId);
    if (s) s.estado = 'libre';
  }

  const queue = sortWaitlistForCenter(db.waitlist.filter((w) => w.centerId === booking.centerId));
  const promoted = queue[0] || null;
  if (promoted) {
    sendRealEmail(promoted.userEmail, `¡Es tu turno en ParkSalud! Se liberó el espacio ${booking.slotId}`,
      mailShell('🎉 ¡Es tu turno!', '#15803d', `
        <p>Hola <strong>${esc(promoted.userName)}</strong>, eras el <strong>#1 de la fila</strong> en <strong>${esc(booking.centerName)}</strong> y se liberó el espacio <strong>${esc(booking.slotId)}</strong>.</p>
        <p>Abre ParkSalud y tómalo ahora.</p>`)).catch(() => {});
  }

  saveDB(db);
  res.json({ ok: true, locations: db.locations, promotedUser: promoted ? maskName(promoted.userName) : null });
});

/* ---------------- Fila de espera (acciones) ---------------- */

app.post('/api/waitlist/join', requireUser, (req, res) => {
  const { centerId } = req.body;
  const db = req.db;
  const user = req.user;

  const found = findCenter(db, centerId);
  if (!found) return res.status(404).json({ ok: false, error: 'Centro de salud no encontrado.' });

  if (db.bookings.some((b) => lower(b.userEmail) === lower(user.email) && b.active)) {
    return res.status(400).json({ ok: false, error: 'Ya tienes un espacio asignado. No necesitas hacer fila.' });
  }
  if (db.waitlist.some((w) => lower(w.userEmail) === lower(user.email))) {
    return res.status(400).json({ ok: false, error: 'Ya estás anotado en una fila de espera.' });
  }

  const entry = {
    id: 'WL-' + crypto.randomInt(1000, 10000),
    centerId: found.center.id,
    centerName: found.center.nombre,
    userName: user.name,
    userEmail: user.email,
    plate: user.plate,
    priority: req.body.priority === 'accesible' ? 'accesible' : 'general',
    joinedAt: nowTime()
  };
  db.waitlist.push(entry);
  saveDB(db);

  const ordered = sortWaitlistForCenter(db.waitlist.filter((w) => w.centerId === entry.centerId));
  const position = ordered.findIndex((w) => w.id === entry.id) + 1;
  res.json({ ok: true, position, peopleAhead: position - 1, totalWaiting: ordered.length });
});

app.post('/api/waitlist/leave', (req, res) => {
  const tokenData = readToken(bearer(req));
  if (!tokenData) return res.status(401).json({ ok: false, code: 'AUTH', error: 'Tu sesión expiró.' });

  const db = loadDB();
  const before = db.waitlist.length;
  db.waitlist = db.waitlist.filter((w) => {
    if (tokenData.role === 'admin') return w.id !== req.body.entryId;
    return lower(w.userEmail) !== lower(tokenData.email);
  });
  if (db.waitlist.length !== before) saveDB(db);
  res.json({ ok: true });
});

/* ---------------- Administración ---------------- */

function adminPayload(db) {
  const cfg = loadGmailConfig();
  return {
    ok: true,
    users: db.users.map(({ pass, ...u }) => u),
    bookings: db.bookings,
    waitlist: db.waitlist,
    provider: emailProvider(),
    senderConfigured: Boolean(emailProvider()),
    senderEmail: process.env.BREVO_SENDER_EMAIL || cfg.user || ''
  };
}

app.post('/api/admin/login', limiter('admin', 10, 15 * 60 * 1000), (req, res) => {
  const user = String(req.body.user || '');
  const pass = String(req.body.pass || '');
  const okUser = user.length === ADMIN_USER.length && crypto.timingSafeEqual(Buffer.from(user), Buffer.from(ADMIN_USER));
  const okPass = pass.length === ADMIN_PASS.length && crypto.timingSafeEqual(Buffer.from(pass), Buffer.from(ADMIN_PASS));
  if (!okUser || !okPass) {
    return res.status(401).json({ ok: false, error: 'Credenciales de administrador incorrectas.' });
  }
  res.json({ ...adminPayload(loadDB()), token: signToken({ role: 'admin' }, ADMIN_SESSION_MS) });
});

app.get('/api/admin/data', requireAdmin, (req, res) => res.json(adminPayload(loadDB())));

app.post('/api/admin/gmail-sender', requireAdmin, (req, res) => {
  const senderEmail = String(req.body.senderEmail || '').trim();
  const appPass = String(req.body.appPass || '').replace(/\s+/g, '');
  if (!isEmail(senderEmail) || appPass.length < 8) {
    return res.status(400).json({ ok: false, error: 'Revisa el correo y la contraseña de aplicación.' });
  }
  fs.writeFileSync(GMAIL_CFG_FILE, JSON.stringify({ user: senderEmail, appPass }, null, 2), { mode: 0o600 });
  res.json({ ok: true });
});

app.get('/api/admin/report.xlsx', requireAdmin, async (req, res) => {
  try {
    const buf = await buildReport(loadDB());
    const d = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Reporte_ParkSalud_${d}.xlsx"`);
    res.send(Buffer.from(buf));
  } catch (err) {
    console.error('Error generando el Excel:', err);
    res.status(500).json({ ok: false, error: 'No se pudo generar el Excel.' });
  }
});

/* ---------------- Errores ---------------- */

app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'Ruta no encontrada.' }));
app.use((err, req, res, next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ ok: false, error: 'Solicitud inválida.' });
  res.status(500).json({ ok: false, error: 'Error interno del servidor.' });
});

app.listen(PORT, () => {
  console.log('====================================================');
  console.log(`  ParkSalud Chile corriendo en http://localhost:${PORT}`);
  console.log('====================================================');
});
