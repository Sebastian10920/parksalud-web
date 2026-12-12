const INITIAL_LOCATIONS = {
  "Región Metropolitana": {
    "Providencia": [
      {
        id: "rm-prov-salvador",
        nombre: "Hospital del Salvador",
        direccion: "Av. Salvador 364, Providencia",
        alternativa: "Subterráneo Plaza de la Aviación (180 m)",
        nivel: "Nivel -1 · Sector A",
        horario: "24/7 Urgencia y Consultas",
        tiempoRotacionMin: 14,
        slots: [
          { id: "A-01", estado: "libre", accesible: true, techado: true, indicacion: "Acceso Av. Salvador, 15 m a la derecha junto a rampa de ascensores." },
          { id: "A-02", estado: "ocupado", accesible: true, techado: true, indicacion: "Sector preferente frente a admisión central." },
          { id: "A-03", estado: "libre", accesible: false, techado: true, indicacion: "Pasillo A, 30 m de entrada principal." },
          { id: "A-04", estado: "reservado", accesible: false, techado: true, indicacion: "Pasillo A, sector norte junto a caseta." },
          { id: "B-01", estado: "libre", accesible: false, techado: false, indicacion: "Pasillo B, cercano a farmacia ambulatoria." },
          { id: "B-02", estado: "libre", accesible: true, techado: false, indicacion: "Pasillo B, bahía ancha especial silla de ruedas." }
        ]
      },
      {
        id: "rm-prov-clinica",
        nombre: "Clínica Providencia",
        direccion: "Av. Manuel Montt 1020, Providencia",
        alternativa: "Estacionamiento Público Manuel Montt (120 m)",
        nivel: "Subterráneo 1 · Ala Norte",
        horario: "07:00 – 22:30 hrs",
        tiempoRotacionMin: 12,
        slots: [
          { id: "N-01", estado: "libre", accesible: true, techado: true, indicacion: "Nivel 1, junto a ascensor principal." },
          { id: "N-02", estado: "libre", accesible: false, techado: true, indicacion: "Nivel 1, fila A techada." },
          { id: "N-03", estado: "ocupado", accesible: false, techado: true, indicacion: "Nivel 1, fila A." },
          { id: "N-04", estado: "libre", accesible: false, techado: true, indicacion: "Nivel 1, fila B." }
        ]
      }
    ],
    "La Florida": [
      {
        id: "rm-lf-dra-eloisa",
        nombre: "Hospital Dra. Eloísa Díaz (La Florida)",
        direccion: "Av. Froilán Roa 6542, La Florida",
        alternativa: "Estacionamiento Mallplaza Vespucio sector salud (220 m)",
        nivel: "Nivel -1 · Acceso Froilán Roa",
        horario: "24/7 Urgencia y Policlínico",
        tiempoRotacionMin: 15,
        slots: [
          { id: "LF-01", estado: "libre", accesible: true, techado: true, indicacion: "Acceso principal Froilán Roa, sin escalones." },
          { id: "LF-02", estado: "libre", accesible: false, techado: true, indicacion: "Sector Consultorios Externos, fila 1." },
          { id: "LF-03", estado: "ocupado", accesible: false, techado: true, indicacion: "Sector Consultorios Externos, fila 1." },
          { id: "LF-04", estado: "libre", accesible: true, techado: true, indicacion: "Junto a acceso Urgencia Ambulatoria." },
          { id: "LF-05", estado: "reservado", accesible: false, techado: false, indicacion: "Fila 2, sector exterior norte." },
          { id: "LF-06", estado: "ocupado", accesible: false, techado: false, indicacion: "Fila 2, cercano a salida Vicuña Mackenna." }
        ]
      },
      {
        id: "rm-lf-cesfam",
        nombre: "CESFAM La Florida",
        direccion: "Av. Vicuña Mackenna 10777, La Florida",
        alternativa: "Estacionamiento lateral calle interior (80 m)",
        nivel: "Patio Nivel Calle · Sector Único",
        horario: "08:00 – 20:00 hrs",
        tiempoRotacionMin: 10,
        slots: [
          { id: "CF-01", estado: "libre", accesible: true, techado: false, indicacion: "Frente a puerta principal y rampa." },
          { id: "CF-02", estado: "libre", accesible: false, techado: false, indicacion: "Patio interior izquierdo." },
          { id: "CF-03", estado: "ocupado", accesible: false, techado: false, indicacion: "Patio interior derecho." }
        ]
      }
    ],
    "Santiago Centro": [
      {
        id: "rm-stgo-posta",
        nombre: "Hospital de Urgencia Asistencia Pública (Posta Central)",
        direccion: "Av. Portugal 125, Santiago",
        alternativa: "Estacionamiento Subterráneo Portugal (110 m)",
        nivel: "Nivel -1 · Zona Urgencia",
        horario: "24/7 Atención Continua",
        tiempoRotacionMin: 16,
        slots: [
          { id: "PC-01", estado: "libre", accesible: true, techado: true, indicacion: "Entrada Av. Portugal, costado rampa." },
          { id: "PC-02", estado: "ocupado", accesible: false, techado: true, indicacion: "Zona visitas fila A." },
          { id: "PC-03", estado: "libre", accesible: false, techado: true, indicacion: "Zona visitas fila B." },
          { id: "PC-04", estado: "ocupado", accesible: false, techado: true, indicacion: "Zona visitas fila B." }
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
        nivel: "Nivel -1 · Torre Nueva",
        horario: "24/7 Urgencia y Hospitalización",
        tiempoRotacionMin: 13,
        slots: [
          { id: "GF-01", estado: "libre", accesible: true, techado: true, indicacion: "Acceso calle Álvarez, nivel calle." },
          { id: "GF-02", estado: "libre", accesible: false, techado: true, indicacion: "Sector Torre Nueva, nivel -1." },
          { id: "GF-03", estado: "ocupado", accesible: false, techado: true, indicacion: "Sector Torre Nueva, nivel -1." },
          { id: "GF-04", estado: "libre", accesible: true, techado: true, indicacion: "Junto a ascensor Torre Nueva." }
        ]
      }
    ],
    "Valparaíso": [
      {
        id: "val-valpo-vanburen",
        nombre: "Hospital Carlos Van Buren",
        direccion: "San Ignacio 725, Valparaíso",
        alternativa: "Estacionamiento Av. Colón (140 m)",
        nivel: "Patio Central · Sector San Ignacio",
        horario: "24/7 Urgencia y Consultas",
        tiempoRotacionMin: 15,
        slots: [
          { id: "VB-01", estado: "libre", accesible: true, techado: false, indicacion: "Ingreso San Ignacio, 10 m de recepción." },
          { id: "VB-02", estado: "reservado", accesible: false, techado: false, indicacion: "Patio central." },
          { id: "VB-03", estado: "libre", accesible: false, techado: false, indicacion: "Sector Policlínico." }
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
        nivel: "Nivel -1 · Torre Paciente Crítico",
        horario: "24/7 Atención Continua",
        tiempoRotacionMin: 14,
        slots: [
          { id: "HG-01", estado: "libre", accesible: true, techado: true, indicacion: "Acceso San Martín, frente a ascensor." },
          { id: "HG-02", estado: "libre", accesible: false, techado: true, indicacion: "Sector Torre Paciente Crítico." },
          { id: "HG-03", estado: "ocupado", accesible: false, techado: true, indicacion: "Sector Consultorio Adosado." }
        ]
      }
    ]
  }
};

const INITIAL_WAITLIST = [
  {
    id: "WL-501",
    centerId: "rm-prov-salvador",
    centerName: "Hospital del Salvador",
    userName: "Javiera Contreras",
    userEmail: "javiera.c@gmail.com",
    plate: "RTGH-82",
    priority: "accesible",
    joinedAt: "20:02",
    etaMinutes: 6
  },
  {
    id: "WL-502",
    centerId: "rm-prov-salvador",
    centerName: "Hospital del Salvador",
    userName: "Matías Sepúlveda",
    userEmail: "m.sepulveda@gmail.com",
    plate: "PLKJ-19",
    priority: "general",
    joinedAt: "20:09",
    etaMinutes: 14
  },
  {
    id: "WL-503",
    centerId: "rm-lf-dra-eloisa",
    centerName: "Hospital Dra. Eloísa Díaz (La Florida)",
    userName: "Rosa Morales",
    userEmail: "rosa.morales@gmail.com",
    plate: "BVCX-64",
    priority: "accesible",
    joinedAt: "19:58",
    etaMinutes: 5
  },
  {
    id: "WL-504",
    centerId: "rm-lf-dra-eloisa",
    centerName: "Hospital Dra. Eloísa Díaz (La Florida)",
    userName: "Felipe Araya",
    userEmail: "felipe.araya@gmail.com",
    plate: "WERT-31",
    priority: "general",
    joinedAt: "20:05",
    etaMinutes: 12
  },
  {
    id: "WL-505",
    centerId: "rm-lf-dra-eloisa",
    centerName: "Hospital Dra. Eloísa Díaz (La Florida)",
    userName: "Daniela Rojas",
    userEmail: "daniela.rojas@gmail.com",
    plate: "MNBV-90",
    priority: "general",
    joinedAt: "20:11",
    etaMinutes: 19
  },
  {
    id: "WL-506",
    centerId: "rm-stgo-posta",
    centerName: "Hospital de Urgencia Asistencia Pública (Posta Central)",
    userName: "Jorge Valdés",
    userEmail: "jorge.valdes@gmail.com",
    plate: "DFGH-11",
    priority: "accesible",
    joinedAt: "20:04",
    etaMinutes: 8
  }
];

module.exports = { INITIAL_LOCATIONS, INITIAL_WAITLIST };
