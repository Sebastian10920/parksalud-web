const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'database.json');
const GMAIL_CFG_FILE = path.join(__dirname, 'gmail_config.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const INITIAL_LOCATIONS = {
  "Región Metropolitana": {
    "Providencia": [
      {
        id: "rm-prov-salvador",
        nombre: "Hospital del Salvador",
        direccion: "Av. Salvador 364, Providencia",
        alternativa: "Subterráneo Plaza de la Aviación (180 m)",
        slots: [
          { id: "A-01", estado: "libre", accesible: true, indicacion: "Acceso Av. Salvador, 15 m a la derecha junto a rampa." },
          { id: "A-02", estado: "ocupado", accesible: true, indicacion: "Sector preferente frente a admisión." },
          { id: "A-03", estado: "libre", accesible: false, indicacion: "Pasillo A, 30 m de entrada principal." },
          { id: "A-04", estado: "reservado", accesible: false, indicacion: "Pasillo A, sector norte." },
          { id: "B-01", estado: "libre", accesible: false, indicacion: "Pasillo B, techado cercano a farmacia." },
          { id: "B-02", estado: "libre", accesible: true, indicacion: "Pasillo B, ancho especial silla de ruedas." }
        ]
      },
      {
        id: "rm-prov-clinica",
        nombre: "Clínica Providencia",
        direccion: "Av. Manuel Montt 1020, Providencia",
        alternativa: "Estacionamiento Público Manuel Montt (120 m)",
        slots: [
          { id: "N-01", estado: "libre", accesible: true, indicacion: "Nivel 1, junto a ascensor principal." },
          { id: "N-02", estado: "libre", accesible: false, indicacion: "Nivel 1, fila A." },
          { id: "N-03", estado: "ocupado", accesible: false, indicacion: "Nivel 1, fila A." },
          { id: "N-04", estado: "libre", accesible: false, indicacion: "Nivel 1, fila B." }
        ]
      }
    ],
    "La Florida": [
      {
        id: "rm-lf-dra-eloisa",
        nombre: "Hospital Dra. Eloísa Díaz (La Florida)",
        direccion: "Av. Froilán Roa 6542, La Florida",
        alternativa: "Estacionamiento Mallplaza Vespucio sector salud (220 m)",
        slots: [
          { id: "LF-01", estado: "libre", accesible: true, indicacion: "Acceso principal Froilán Roa, sin escalones." },
          { id: "LF-02", estado: "libre", accesible: false, indicacion: "Sector Consultorios Externos, fila 1." },
          { id: "LF-03", estado: "ocupado", accesible: false, indicacion: "Sector Consultorios Externos, fila 1." },
          { id: "LF-04", estado: "libre", accesible: true, indicacion: "Junto a acceso Urgencia Ambulatoria." },
          { id: "LF-05", estado: "reservado", accesible: false, indicacion: "Fila 2, sector techado." }
        ]
      },
      {
        id: "rm-lf-cesfam",
        nombre: "CESFAM La Florida",
        direccion: "Av. Vicuña Mackenna 10777, La Florida",
        alternativa: "Estacionamiento lateral calle interior (80 m)",
        slots: [
          { id: "CF-01", estado: "libre", accesible: true, indicacion: "Frente a puerta principal." },
          { id: "CF-02", estado: "libre", accesible: false, indicacion: "Patio interior izquierdo." },
          { id: "CF-03", estado: "ocupado", accesible: false, indicacion: "Patio interior derecho." }
        ]
      }
    ],
    "Santiago Centro": [
      {
        id: "rm-stgo-posta",
        nombre: "Hospital de Urgencia Asistencia Pública (Posta Central)",
        direccion: "Av. Portugal 125, Santiago",
        alternativa: "Estacionamiento Subterráneo Portugal (110 m)",
        slots: [
          { id: "PC-01", estado: "libre", accesible: true, indicacion: "Entrada Av. Portugal, costado rampa." },
          { id: "PC-02", estado: "ocupado", accesible: false, indicacion: "Zona visitas fila A." },
          { id: "PC-03", estado: "libre", accesible: false, indicacion: "Zona visitas fila B." }
        ]
      }
    ]
  },
  "Región de Valparaíso": {
    "Viña del Mar": [
      {
        id: "val-vina-fricke",
        nombre: "Hospital Dr. Gustavo Fricke",
        direccion: "Álvarez 1532, Viña del Mar",
        alternativa: "Estacionamiento Calle Limache (150 m)",
        slots: [
          { id: "GF-01", estado: "libre", accesible: true, indicacion: "Acceso calle Álvarez, nivel calle." },
          { id: "GF-02", estado: "libre", accesible: false, indicacion: "Sector Torre Nueva, nivel -1." },
          { id: "GF-03", estado: "ocupado", accesible: false, indicacion: "Sector Torre Nueva, nivel -1." },
          { id: "GF-04", estado: "libre", accesible: true, indicacion: "Junto a ascensor Torre Nueva." }
        ]
      }
    ],
    "Valparaíso": [
      {
        id: "val-valpo-vanburen",
        nombre: "Hospital Carlos Van Buren",
        direccion: "San Ignacio 725, Valparaíso",
        alternativa: "Estacionamiento Av. Colón (140 m)",
        slots: [
          { id: "VB-01", estado: "libre", accesible: true, indicacion: "Ingreso San Ignacio, 10 m de recepción." },
          { id: "VB-02", estado: "reservado", accesible: false, indicacion: "Patio central." },
          { id: "VB-03", estado: "libre", accesible: false, indicacion: "Sector Policlínico." }
        ]
      }
    ]
  },
  "Región del Biobío": {
    "Concepción": [
      {
        id: "bio-conce-regional",
        nombre: "Hospital Clínico Regional Dr. Guillermo Grant Benavente",
        direccion: "San Martín 1436, Concepción",
        alternativa: "Estacionamiento Plaza Perú / Chacabuco (190 m)",
        slots: [
          { id: "HG-01", estado: "libre", accesible: true, indicacion: "Acceso San Martín, frente a ascensor." },
          { id: "HG-02", estado: "libre", accesible: false, indicacion: "Sector Torre Paciente Crítico." },
          { id: "HG-03", estado: "ocupado", accesible: false, indicacion: "Sector Consultorio Adosado." }
        ]
      }
    ]
  }
};

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    const initial = {
      locations: INITIAL_LOCATIONS,
      users: [
        {
          name: "Carlos Muñoz",
          email: "carlos.munoz@gmail.com",
          phone: "+56 9 8765 4321",
          plate: "KLPX-45",
          pass: "1234",
          registeredAt: "05/12/2026 10:15"
        }
      ],
      bookings: [
        {
          id: "BK-1001",
          timestamp: "07/12/2026 09:30",
          userName: "Carlos Muñoz",
          userEmail: "carlos.munoz@gmail.com",
          plate: "KLPX-45",
          region: "Región Metropolitana",
          city: "Providencia",
          centerId: "rm-prov-salvador",
          centerName: "Hospital del Salvador",
          slotId: "A-04",
          type: "Reserva",
          active: true
        }
      ]
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function saveDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

function loadMailConfig() {
  const brevoKey = (process.env.BREVO_API_KEY || "").trim();
  const brevoSender = (process.env.BREVO_SENDER_EMAIL || process.env.GMAIL_USER || "").trim();

  if (brevoKey && brevoSender) {
    return { apiKey: brevoKey, senderEmail: brevoSender };
  }

  if (fs.existsSync(GMAIL_CFG_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(GMAIL_CFG_FILE, 'utf8'));
      return {
        apiKey: (parsed.brevoApiKey || "").trim(),
        senderEmail: (parsed.senderEmail || parsed.user || "").trim()
      };
    } catch (_) {}
  }

  return { apiKey: "", senderEmail: "" };
}

const pendingOtps = new Map();

async function sendRealEmail(toEmail, subject, htmlContent) {
  const cfg = loadMailConfig();
  if (!cfg.apiKey || !cfg.senderEmail) {
    console.log(`\n[FALTA CONFIGURAR BREVO] Para: ${toEmail} | Asunto: ${subject}`);
    return {
      sentReal: false,
      error: "Falta configurar BREVO_API_KEY y BREVO_SENDER_EMAIL en las variables de entorno de Render."
    };
  }

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "accept": "application/json",
        "api-key": cfg.apiKey,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        sender: { name: "ParkSalud Chile", email: cfg.senderEmail },
        to: [{ email: toEmail }],
        subject: subject,
        htmlContent: htmlContent
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Error Brevo:", errText);
      return {
        sentReal: false,
        error: "Brevo rechazó el envío. Revisa BREVO_API_KEY y que BREVO_SENDER_EMAIL sea el correo de tu cuenta Brevo."
      };
    }

    return { sentReal: true };
  } catch (err) {
    console.error("Error de red con Brevo:", err.message);
    return {
      sentReal: false,
      error: "No se pudo conectar con Brevo. Intenta nuevamente en unos segundos."
    };
  }
}

app.get('/api/locations', (req, res) => {
  const db = loadDB();
  res.json(db.locations);
});

app.post('/api/auth/register-request', async (req, res) => {
  try {
    const { name, email, phone, plate, pass } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!name || !cleanEmail || !plate || !pass) {
      return res.status(400).json({ ok: false, error: "Completa todos los campos obligatorios." });
    }

    const db = loadDB();
    if (db.users.some(u => u.email.toLowerCase() === cleanEmail)) {
      return res.status(400).json({ ok: false, error: "Este correo ya está registrado. Inicia sesión." });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    pendingOtps.set(cleanEmail, {
      code,
      expiresAt: Date.now() + 10 * 60 * 1000,
      userData: {
        name: name.trim(),
        email: cleanEmail,
        phone: (phone || '').trim(),
        plate: plate.trim().toUpperCase(),
        pass
      }
    });

    const htmlMail = `
      <div style="font-family:Arial,sans-serif; max-width:520px; margin:auto; border:1px solid #e2e8f0; border-radius:12px; padding:24px;">
        <h2 style="color:#0b5ed7; margin-top:0;">🏥 ParkSalud Chile</h2>
        <p>Hola <strong>${name.trim()}</strong>,</p>
        <p>Usa el siguiente código de verificación para completar tu registro en <strong>ParkSalud</strong>:</p>
        <div style="background:#eff6ff; border:2px dashed #0b5ed7; border-radius:10px; padding:16px; text-align:center; font-size:28px; font-weight:bold; letter-spacing:6px; color:#084298; margin:18px 0;">
          ${code}
        </div>
        <p style="font-size:13px; color:#64748b;">Este código vence en 10 minutos.</p>
      </div>
    `;

    console.log(`[OTP GENERADO] ${cleanEmail} -> ${code}`);
    const mailRes = await sendRealEmail(cleanEmail, `${code} es tu código de registro - ParkSalud`, htmlMail);

    if (!mailRes.sentReal) {
      return res.status(400).json({ ok: false, error: mailRes.error });
    }

    res.json({
      ok: true,
      message: `¡Código enviado a ${cleanEmail}! Dile al usuario que revise su correo.`
    });
  } catch (err) {
    console.error("Error enviando OTP:", err);
    res.status(500).json({ ok: false, error: "Error interno al enviar el correo." });
  }
});

app.post('/api/auth/register-verify', async (req, res) => {
  try {
    const cleanEmail = (req.body.email || '').trim().toLowerCase();
    const code = (req.body.code || '').trim();

    const record = pendingOtps.get(cleanEmail);
    if (!record) {
      return res.status(400).json({ ok: false, error: "No hay registro pendiente o el código expiró." });
    }
    if (Date.now() > record.expiresAt) {
      pendingOtps.delete(cleanEmail);
      return res.status(400).json({ ok: false, error: "El código venció. Solicita uno nuevo." });
    }
    if (record.code !== code) {
      return res.status(400).json({ ok: false, error: "Código incorrecto. Revisa el correo e inténtalo de nuevo." });
    }

    const db = loadDB();
    const now = new Date();
    const newUser = {
      ...record.userData,
      registeredAt: now.toLocaleDateString("es-CL") + " " + now.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
    };

    db.users.push(newUser);
    saveDB(db);
    pendingOtps.delete(cleanEmail);

    const welcomeHtml = `
      <div style="font-family:Arial,sans-serif; max-width:520px; margin:auto; border:1px solid #e2e8f0; border-radius:12px; padding:24px;">
        <h2 style="color:#15803d; margin-top:0;">✅ ¡Ya entraste a tu cuenta ParkSalud!</h2>
        <p>Hola <strong>${newUser.name}</strong>,</p>
        <p>Tu correo fue verificado correctamente y tu cuenta ya está activa:</p>
        <ul>
          <li><strong>Correo:</strong> ${newUser.email}</li>
          <li><strong>Patente:</strong> ${newUser.plate}</li>
        </ul>
      </div>
    `;
    sendRealEmail(newUser.email, "¡Bienvenido/a! Ya entraste a tu cuenta ParkSalud", welcomeHtml).catch(() => {});

    const { pass, ...safeUser } = newUser;
    res.json({ ok: true, user: safeUser });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Error verificando el código." });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const cleanEmail = (req.body.email || '').trim().toLowerCase();
  const pass = req.body.pass || '';
  const db = loadDB();

  const found = db.users.find(u => u.email.toLowerCase() === cleanEmail && u.pass === pass);
  if (!found) {
    return res.status(401).json({ ok: false, error: "Correo o contraseña incorrectos." });
  }

  const now = new Date();
  const timeStr = now.toLocaleDateString("es-CL") + " " + now.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });

  sendRealEmail(
    found.email,
    "Aviso de acceso: Ya entraste a tu cuenta ParkSalud",
    `<p>Hola <strong>${found.name}</strong>, confirmamos que acabas de ingresar a tu cuenta en <strong>ParkSalud Chile</strong> el ${timeStr} (Patente: ${found.plate}).</p>`
  ).catch(() => {});

  const { pass: _, ...safeUser } = found;
  res.json({ ok: true, user: safeUser });
});

app.get('/api/bookings/user/:email', (req, res) => {
  const email = req.params.email.toLowerCase();
  const db = loadDB();
  const active = db.bookings.find(b => b.userEmail.toLowerCase() === email && b.active) || null;
  res.json({ active });
});

app.post('/api/bookings', async (req, res) => {
  const { userEmail, region, city, centerId, slotId, modality } = req.body;
  const db = loadDB();

  const user = db.users.find(u => u.email.toLowerCase() === (userEmail || '').toLowerCase());
  if (!user) return res.status(401).json({ ok: false, error: "Debes iniciar sesión primero." });

  if (db.bookings.some(b => b.userEmail.toLowerCase() === user.email.toLowerCase() && b.active)) {
    return res.status(400).json({ ok: false, error: "Ya tienes un espacio activo. Libéralo antes de tomar otro." });
  }

  const center = db.locations[region]?.[city]?.find(c => c.id === centerId);
  if (!center) return res.status(404).json({ ok: false, error: "Centro de salud no encontrado." });

  const slot = center.slots.find(s => s.id === slotId);
  if (!slot || slot.estado !== 'libre') {
    return res.status(400).json({ ok: false, error: "Este espacio ya no está disponible." });
  }

  slot.estado = modality === 'Reserva' ? 'reservado' : 'ocupado';
  const now = new Date();
  const timestamp = now.toLocaleDateString("es-CL") + " " + now.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });

  const booking = {
    id: "BK-" + Math.floor(1000 + Math.random() * 9000),
    timestamp,
    userName: user.name,
    userEmail: user.email,
    plate: user.plate,
    region,
    city,
    centerId: center.id,
    centerName: center.nombre,
    slotId: slot.id,
    type: modality,
    active: true
  };

  db.bookings.unshift(booking);
  saveDB(db);

  sendRealEmail(
    user.email,
    `Comprobante ParkSalud: Espacio ${slot.id} (${modality})`,
    `<p>Hola <strong>${user.name}</strong>, confirmamos tu <strong>${modality}</strong> del espacio <strong>${slot.id}</strong> en <strong>${center.nombre}</strong> (${city}, ${region}) para la patente <strong>${user.plate}</strong>.</p>`
  ).catch(() => {});

  res.json({ ok: true, booking, locations: db.locations });
});

app.post('/api/bookings/release', (req, res) => {
  const { bookingId } = req.body;
  const db = loadDB();
  const booking = db.bookings.find(b => b.id === bookingId);
  if (!booking) return res.status(404).json({ ok: false, error: "Registro no encontrado." });

  booking.active = false;
  Object.values(db.locations).forEach(cities => {
    Object.values(cities).forEach(centers => {
      centers.forEach(c => {
        if (c.id === booking.centerId) {
          const s = c.slots.find(x => x.id === booking.slotId);
          if (s) s.estado = 'libre';
        }
      });
    });
  });

  saveDB(db);
  res.json({ ok: true, locations: db.locations });
});

app.post('/api/admin/login', (req, res) => {
  const { user, pass } = req.body;
  if (user === 'admin' && pass === 'parksalud2026') {
    const db = loadDB();
    const cfg = loadMailConfig();
    return res.json({
      ok: true,
      users: db.users.map(({ pass, ...u }) => u),
      bookings: db.bookings,
      senderConfigured: Boolean(cfg.apiKey && cfg.senderEmail),
      senderEmail: cfg.senderEmail || ""
    });
  }
  res.status(401).json({ ok: false, error: "Credenciales de administrador incorrectas." });
});

app.get('/api/admin/data', (req, res) => {
  const db = loadDB();
  const cfg = loadMailConfig();
  res.json({
    ok: true,
    users: db.users.map(({ pass, ...u }) => u),
    bookings: db.bookings,
    senderConfigured: Boolean(cfg.apiKey && cfg.senderEmail),
    senderEmail: cfg.senderEmail || ""
  });
});

app.post('/api/admin/gmail-sender', (req, res) => {
  const { senderEmail, appPass } = req.body;
  fs.writeFileSync(GMAIL_CFG_FILE, JSON.stringify({
    senderEmail: (senderEmail || '').trim(),
    brevoApiKey: (appPass || '').trim()
  }, null, 2));
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`  ParkSalud Chile corriendo en http://localhost:${PORT}`);
  console.log(`====================================================`);
});
