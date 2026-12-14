/* =====================================================================
   ParkSalud Chile · Reporte en Excel (.xlsx)
   Hojas: Resumen · Movimientos · Usuarios · Fila de espera · Bahías
   ===================================================================== */
const ExcelJS = require('exceljs');

const C = {
  navy: 'FF0A2F55', blue: 'FF0B6FB8', teal: 'FF0F9D8F',
  ink: 'FF1F2937', muted: 'FF64748B', line: 'FFD5E0EA',
  band: 'FFF4F8FC', white: 'FFFFFFFF', soft: 'FFEAF3FB',
  okBg: 'FFDCFCE7', okFg: 'FF166534',
  warnBg: 'FFFEF3C7', warnFg: 'FF92400E',
  infoBg: 'FFDBEAFE', infoFg: 'FF1E40AF',
  greyBg: 'FFE5E7EB', greyFg: 'FF374151',
  tealBg: 'FFCCFBF1', tealFg: 'FF0F766E',
  badBg: 'FFFEE2E2', badFg: 'FF991B1B'
};
const FONT = 'Arial';
const LAST = 5000; // filas que cubren las fórmulas (el reporte puede crecer)

const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const thin = (argb = C.line) => ({ style: 'thin', color: { argb } });
const allBorders = (argb) => ({ top: thin(argb), left: thin(argb), bottom: thin(argb), right: thin(argb) });

/* "07/12/2026 09:30" -> Date (UTC, para que Excel muestre la misma hora) */
function parseStamp(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?$/.exec(String(s || '').trim());
  if (!m) return null;
  return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)));
}

function santiagoNow() {
  const d = new Date();
  const date = d.toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', year: 'numeric' });
  const time = d.toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hour12: false });
  return `${date} ${time}`;
}

function styleRange(ws, ref, style) {
  const [a, b] = ref.split(':');
  const first = ws.getCell(a), last = ws.getCell(b || a);
  for (let r = first.row; r <= last.row; r++) {
    for (let c = first.col; c <= last.col; c++) Object.assign(ws.getCell(r, c), style);
  }
}

/* Banner superior con título y subtítulo (hojas de datos) */
function banner(ws, lastCol, title, subtitle) {
  ws.mergeCells(1, 1, 2, lastCol);
  const t = ws.getCell(1, 1);
  t.value = title;
  t.font = { name: FONT, size: 18, bold: true, color: { argb: C.white } };
  t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  for (let r = 1; r <= 2; r++) for (let c = 1; c <= lastCol; c++) ws.getCell(r, c).fill = fill(C.navy);
  ws.getRow(1).height = 20; ws.getRow(2).height = 20;

  ws.mergeCells(3, 1, 3, lastCol);
  const s = ws.getCell(3, 1);
  s.value = subtitle;
  s.font = { name: FONT, size: 10, italic: true, color: { argb: C.muted } };
  s.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  for (let c = 1; c <= lastCol; c++) ws.getCell(3, c).fill = fill(C.soft);
  ws.getRow(3).height = 20;
}

function headerRow(ws, rowNum, labels) {
  const row = ws.getRow(rowNum);
  labels.forEach((l, i) => {
    const c = row.getCell(i + 1);
    c.value = l;
    c.font = { name: FONT, size: 10, bold: true, color: { argb: C.white } };
    c.fill = fill(C.blue);
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    c.border = { top: thin(C.blue), bottom: { style: 'medium', color: { argb: C.teal } }, left: thin(C.blue), right: thin(C.blue) };
  });
  row.height = 26;
}

function dataCell(cell, { center = false, mono = false, bold = false, band = false, fmt } = {}) {
  cell.font = { name: mono ? 'Consolas' : FONT, size: 10, bold, color: { argb: C.ink } };
  cell.alignment = { vertical: 'middle', horizontal: center ? 'center' : 'left', indent: center ? 0 : 1, wrapText: false };
  cell.border = allBorders();
  if (band) cell.fill = fill(C.band);
  if (fmt) cell.numFmt = fmt;
}

function chip(cell, bg, fg) {
  cell.fill = fill(bg);
  cell.font = { name: FONT, size: 10, bold: true, color: { argb: fg } };
  cell.alignment = { vertical: 'middle', horizontal: 'center' };
}

function printSetup(ws, titleRow, landscape = true) {
  ws.pageSetup = {
    orientation: landscape ? 'landscape' : 'portrait', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 },
    printTitlesRow: titleRow ? `${titleRow}:${titleRow}` : undefined
  };
  ws.headerFooter.oddFooter = '&L&8ParkSalud Chile&C&8Página &P de &N&R&8&D';
}

function dataSheet(wb, { name, tab, title, count, labels, widths, rows, build }) {
  const ws = wb.addWorksheet(name, { properties: { tabColor: { argb: tab } }, views: [{ state: 'frozen', ySplit: 4, showGridLines: false }] });
  ws.columns = widths.map(w => ({ width: w }));
  banner(ws, labels.length, title, count);
  headerRow(ws, 4, labels);
  rows.forEach((item, i) => build(ws, ws.getRow(5 + i), item, i % 2 === 1));
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: labels.length } };
  printSetup(ws, 4);
  return ws;
}

async function buildReport(db) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ParkSalud Chile';
  wb.title = 'Reporte ParkSalud Chile';
  wb.created = new Date();

  const stamp = santiagoNow();
  const bookings = [...(db.bookings || [])];
  const users = db.users || [];
  const waitlist = db.waitlist || [];

  /* centros y bahías (para resumen y hoja Bahías) */
  const centers = [];
  for (const region of Object.keys(db.locations || {})) {
    for (const city of Object.keys(db.locations[region])) {
      for (const c of db.locations[region][city]) centers.push({ region, city, ...c });
    }
  }

  const sumWs = wb.addWorksheet('Resumen', { properties: { tabColor: { argb: C.navy } }, views: [{ showGridLines: false }] });

  /* ---------------- MOVIMIENTOS ---------------- */
  const bookingLabels = ['ID', 'Fecha y hora', 'Usuario', 'Correo', 'Patente', 'Región', 'Comuna', 'Centro de salud', 'Bahía', 'Modalidad', 'Estado'];
  dataSheet(wb, {
    name: 'Movimientos', tab: C.blue, title: 'Movimientos de bahías',
    count: `${bookings.length} registros · Generado el ${stamp}`,
    labels: bookingLabels, widths: [11, 18, 24, 32, 12, 24, 16, 46, 9, 16, 13], rows: bookings,
    build(ws, row, b, band) {
      const vals = [b.id, parseStamp(b.timestamp) || b.timestamp, b.userName, b.userEmail, b.plate, b.region, b.city, b.centerName, b.slotId, b.type, b.active ? 'Activo' : 'Finalizado'];
      vals.forEach((v, i) => { row.getCell(i + 1).value = v; });
      row.height = 20;
      const centered = [1, 5, 9];
      vals.forEach((_, i) => dataCell(row.getCell(i + 1), { center: centered.includes(i + 1), mono: i + 1 === 5 || i + 1 === 9, band }));
      row.getCell(2).numFmt = 'dd/mm/yyyy hh:mm'; row.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };
      if (b.type === 'Reserva') chip(row.getCell(10), C.warnBg, C.warnFg); else chip(row.getCell(10), C.infoBg, C.infoFg);
      if (b.active) chip(row.getCell(11), C.okBg, C.okFg); else chip(row.getCell(11), C.greyBg, C.greyFg);
      row.getCell(10).border = allBorders(); row.getCell(11).border = allBorders();
    }
  });

  /* ---------------- USUARIOS ---------------- */
  dataSheet(wb, {
    name: 'Usuarios', tab: C.teal, title: 'Usuarios registrados',
    count: `${users.length} usuarios · Generado el ${stamp}`,
    labels: ['Nombre', 'Teléfono', 'Patente', 'Correo', 'Registro', 'Usos'], widths: [26, 18, 12, 34, 18, 9], rows: users,
    build(ws, row, u, band) {
      const uses = bookings.filter(b => b.userEmail === u.email).length;
      row.getCell(1).value = u.name; row.getCell(2).value = u.phone || '—'; row.getCell(3).value = u.plate;
      row.getCell(4).value = u.email; row.getCell(5).value = parseStamp(u.registeredAt) || u.registeredAt;
      row.getCell(6).value = { formula: `COUNTIF(Movimientos!$D$5:$D$${LAST},D${row.number})`, result: uses };
      row.height = 20;
      for (let i = 1; i <= 6; i++) dataCell(row.getCell(i), { center: [2, 3, 5, 6].includes(i), mono: i === 3, bold: i === 1, band });
      row.getCell(5).numFmt = 'dd/mm/yyyy hh:mm';
    }
  });

  /* ---------------- FILA DE ESPERA ---------------- */
  dataSheet(wb, {
    name: 'Fila de espera', tab: 'FFE8A317', title: 'Fila de espera actual',
    count: `${waitlist.length} personas esperando · Generado el ${stamp}`,
    labels: ['ID', 'Hora de ingreso', 'Nombre', 'Correo', 'Patente', 'Centro de salud', 'Prioridad', 'Espera estimada (min)'], widths: [10, 15, 24, 32, 12, 46, 14, 16], rows: waitlist,
    build(ws, row, w, band) {
      const vals = [w.id, w.joinedAt, w.userName, w.userEmail, w.plate, w.centerName, w.priority === 'accesible' ? 'Preferente' : 'General', w.etaMinutes ?? ''];
      vals.forEach((v, i) => { row.getCell(i + 1).value = v; dataCell(row.getCell(i + 1), { center: [1, 2, 5, 7, 8].includes(i + 1), mono: i + 1 === 5, band }); });
      row.height = 20;
      if (w.priority === 'accesible') chip(row.getCell(7), C.tealBg, C.tealFg); else chip(row.getCell(7), C.greyBg, C.greyFg);
      row.getCell(7).border = allBorders();
    }
  });

  /* ---------------- BAHÍAS ---------------- */
  const slotRows = [];
  centers.forEach(c => c.slots.forEach(s => slotRows.push({ c, s })));
  dataSheet(wb, {
    name: 'Bahías', tab: 'FF6B7280', title: 'Estado de las bahías',
    count: `${slotRows.length} bahías en ${centers.length} centros · Estado al ${stamp}`,
    labels: ['Centro de salud', 'Comuna', 'Bahía', 'Estado', 'Techada', 'Preferente', 'Cómo encontrarla'], widths: [46, 16, 9, 14, 11, 12, 70], rows: slotRows,
    build(ws, row, { c, s }, band) {
      const estado = s.estado === 'libre' ? 'Libre' : s.estado === 'reservado' ? 'Reservada' : 'Ocupada';
      const vals = [c.nombre, c.city, s.id, estado, s.techado ? 'Sí' : 'No', s.accesible ? 'Sí' : 'No', s.indicacion || ''];
      vals.forEach((v, i) => { row.getCell(i + 1).value = v; dataCell(row.getCell(i + 1), { center: [3, 4, 5, 6].includes(i + 1), mono: i + 1 === 3, band }); });
      row.height = 20;
      if (estado === 'Libre') chip(row.getCell(4), C.okBg, C.okFg);
      else if (estado === 'Reservada') chip(row.getCell(4), C.warnBg, C.warnFg);
      else chip(row.getCell(4), C.badBg, C.badFg);
      row.getCell(4).border = allBorders();
      if (s.accesible) { row.getCell(6).font = { name: FONT, size: 10, bold: true, color: { argb: C.tealFg } }; }
    }
  });

  /* ---------------- RESUMEN ---------------- */
  const ws = sumWs;
  ws.columns = [{ width: 2 }, { width: 17 }, { width: 17 }, { width: 17 }, ...Array(9).fill({ width: 13 }), { width: 2 }];
  ws.getRow(1).height = 8;

  ws.mergeCells('B2:M3');
  const t = ws.getCell('B2');
  t.value = 'ParkSalud Chile · Reporte de uso';
  t.font = { name: FONT, size: 22, bold: true, color: { argb: C.white } };
  t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  styleRange(ws, 'B2:M3', { fill: fill(C.navy) });
  ws.getRow(2).height = 22; ws.getRow(3).height = 22;
  ws.mergeCells('B4:M4');
  const sub = ws.getCell('B4');
  sub.value = `Estacionamientos para centros de salud · Generado el ${stamp}`;
  sub.font = { name: FONT, size: 10, italic: true, color: { argb: C.navy } };
  sub.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  styleRange(ws, 'B4:M4', { fill: fill(C.soft) });
  ws.getRow(4).height = 22;
  ws.getRow(5).height = 10;

  const activos = bookings.filter(b => b.active).length;
  const reservas = bookings.filter(b => b.type === 'Reserva').length;
  const ocupados = bookings.filter(b => b.type === 'Ocupado Ahora').length;
  const kpis = [
    ['TOTAL DE MOVIMIENTOS', `COUNTA(Movimientos!$A$5:$A$${LAST})`, bookings.length, C.blue],
    ['LUGARES ACTIVOS AHORA', `COUNTIF(Movimientos!$K$5:$K$${LAST},"Activo")`, activos, C.okFg],
    ['RESERVAS', `COUNTIF(Movimientos!$J$5:$J$${LAST},"Reserva")`, reservas, C.warnFg],
    ['OCUPADOS AHORA', `COUNTIF(Movimientos!$J$5:$J$${LAST},"Ocupado Ahora")`, ocupados, C.infoFg],
    ['USUARIOS REGISTRADOS', `COUNTA(Usuarios!$A$5:$A$${LAST})`, users.length, C.tealFg],
    ['EN FILA DE ESPERA', `COUNTA('Fila de espera'!$A$5:$A$${LAST})`, waitlist.length, C.badFg]
  ];
  const colLetters = ['B', 'D', 'F', 'H', 'J', 'L'];
  const nextLetter = (L) => String.fromCharCode(L.charCodeAt(0) + 1);
  kpis.forEach(([label, formula, result, color], i) => {
    const a = colLetters[i], b = nextLetter(a);
    ws.mergeCells(`${a}6:${b}6`); ws.mergeCells(`${a}7:${b}8`);
    const l = ws.getCell(`${a}6`); l.value = label;
    l.font = { name: FONT, size: 8, bold: true, color: { argb: C.muted } };
    l.alignment = { vertical: 'middle', horizontal: 'center' };
    const v = ws.getCell(`${a}7`); v.value = { formula, result };
    v.font = { name: FONT, size: 26, bold: true, color: { argb: color } };
    v.alignment = { vertical: 'middle', horizontal: 'center' };
    v.numFmt = '#,##0';
    styleRange(ws, `${a}6:${b}8`, { fill: fill(C.white) });
    for (let r = 6; r <= 8; r++) for (const col of [a, b]) {
      const cell = ws.getCell(`${col}${r}`);
      cell.border = {
        top: r === 6 ? { style: 'medium', color: { argb: color } } : undefined,
        bottom: r === 8 ? thin() : undefined,
        left: col === a ? thin() : undefined,
        right: col === b ? thin() : undefined
      };
    }
  });
  ws.getRow(6).height = 22; ws.getRow(7).height = 22; ws.getRow(8).height = 22; ws.getRow(9).height = 14;

  const section = (row, text) => {
    ws.mergeCells(`B${row}:M${row}`);
    const c = ws.getCell(`B${row}`);
    c.value = text;
    c.font = { name: FONT, size: 12, bold: true, color: { argb: C.navy } };
    c.alignment = { vertical: 'middle', horizontal: 'left' };
    styleRange(ws, `B${row}:M${row}`, { border: { bottom: { style: 'medium', color: { argb: C.teal } } } });
    ws.getRow(row).height = 24;
  };
  const tableHeader = (row, labels) => {
    // labels: [B:D, E:F, G, H, I, J, K:M]
    const spans = [['B', 'D'], ['E', 'F'], ['G', 'G'], ['H', 'H'], ['I', 'I'], ['J', 'J'], ['K', 'M']];
    spans.forEach(([a, b], i) => {
      if (a !== b) ws.mergeCells(`${a}${row}:${b}${row}`);
      const c = ws.getCell(`${a}${row}`);
      c.value = labels[i];
      styleRange(ws, `${a}${row}:${b}${row}`, {
        fill: fill(C.blue), font: { name: FONT, size: 10, bold: true, color: { argb: C.white } },
        alignment: { vertical: 'middle', horizontal: 'center', wrapText: true },
        border: { top: thin(C.blue), left: thin(C.blue), right: thin(C.blue), bottom: { style: 'medium', color: { argb: C.teal } } }
      });
    });
    ws.getRow(row).height = 28;
  };
  const rowBase = (row, band) => {
    const spans = [['B', 'D'], ['E', 'F'], ['G', 'G'], ['H', 'H'], ['I', 'I'], ['J', 'J'], ['K', 'M']];
    spans.forEach(([a, b]) => {
      if (a !== b) ws.mergeCells(`${a}${row}:${b}${row}`);
      styleRange(ws, `${a}${row}:${b}${row}`, {
        font: { name: FONT, size: 10, color: { argb: C.ink } }, border: allBorders(),
        fill: band ? fill(C.band) : fill(C.white), alignment: { vertical: 'middle', horizontal: 'center' }
      });
    });
    ws.getCell(`B${row}`).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getCell(`B${row}`).font = { name: FONT, size: 10, bold: true, color: { argb: C.ink } };
    ws.getCell(`E${row}`).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(row).height = 20;
  };
  const totalRow = (row) => {
    styleRange(ws, `B${row}:M${row}`, {
      font: { name: FONT, size: 10, bold: true, color: { argb: C.navy } }, fill: fill(C.soft),
      border: { top: { style: 'medium', color: { argb: C.navy } }, bottom: thin(C.navy) }
    });
    ws.getRow(row).height = 22;
  };

  /* Tabla 1: uso por centro */
  let r = 10;
  section(r, 'Uso por centro de salud');
  r++; tableHeader(r, ['Centro de salud', 'Región', 'Movimientos', 'Reservas', 'Ocupados ahora', 'Activos ahora', '% del total']);
  const t1Start = r + 1;
  const t1End = t1Start + Math.max(centers.length, 1) - 1;
  const t1Total = t1End + 1;
  const totalMov = bookings.length;
  centers.forEach((c, i) => {
    const row = t1Start + i;
    rowBase(row, i % 2 === 1);
    const mine = bookings.filter(b => b.centerName === c.nombre);
    const q = `Movimientos!$H$5:$H$${LAST}`;
    ws.getCell(`B${row}`).value = c.nombre;
    ws.getCell(`E${row}`).value = c.region;
    ws.getCell(`G${row}`).value = { formula: `COUNTIF(${q},$B${row})`, result: mine.length };
    ws.getCell(`H${row}`).value = { formula: `COUNTIFS(${q},$B${row},Movimientos!$J$5:$J$${LAST},"Reserva")`, result: mine.filter(b => b.type === 'Reserva').length };
    ws.getCell(`I${row}`).value = { formula: `COUNTIFS(${q},$B${row},Movimientos!$J$5:$J$${LAST},"Ocupado Ahora")`, result: mine.filter(b => b.type === 'Ocupado Ahora').length };
    ws.getCell(`J${row}`).value = { formula: `COUNTIFS(${q},$B${row},Movimientos!$K$5:$K$${LAST},"Activo")`, result: mine.filter(b => b.active).length };
    ws.getCell(`K${row}`).value = { formula: `IFERROR(G${row}/$G$${t1Total},0)`, result: totalMov ? mine.length / totalMov : 0 };
    ws.getCell(`K${row}`).numFmt = '0.0%';
    ws.getCell(`K${row}`).alignment = { vertical: 'middle', horizontal: 'center' };
  });
  totalRow(t1Total);
  ws.getCell(`B${t1Total}`).value = 'Total';
  const sumRes = (key) => centers.reduce((n, c) => n + bookings.filter(b => b.centerName === c.nombre && key(b)).length, 0);
  [['G', () => true], ['H', b => b.type === 'Reserva'], ['I', b => b.type === 'Ocupado Ahora'], ['J', b => b.active]].forEach(([col, fn]) => {
    ws.getCell(`${col}${t1Total}`).value = { formula: `SUM(${col}${t1Start}:${col}${t1End})`, result: sumRes(fn) };
    ws.getCell(`${col}${t1Total}`).alignment = { vertical: 'middle', horizontal: 'center' };
  });
  ws.addConditionalFormatting({
    ref: `K${t1Start}:K${t1End}`,
    rules: [{ type: 'dataBar', priority: 1, gradient: false, minLength: 0, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: 'FF7DB9E8' } }]
  });

  /* Tabla 2: estado actual de bahías */
  r = t1Total + 2;
  section(r, 'Estado actual de las bahías (al generar el reporte)');
  r++; tableHeader(r, ['Centro de salud', 'Región', 'Bahías', 'Libres', 'Reservadas', 'Ocupadas', '% de ocupación']);
  const t2Start = r + 1;
  const t2End = t2Start + Math.max(centers.length, 1) - 1;
  const t2Total = t2End + 1;
  const bq = `'Bahías'!$A$5:$A$${LAST}`;
  const stateOf = (c, e) => c.slots.filter(s => s.estado === e).length;
  centers.forEach((c, i) => {
    const row = t2Start + i;
    rowBase(row, i % 2 === 1);
    const tot = c.slots.length, lib = stateOf(c, 'libre'), res = stateOf(c, 'reservado'), occ = stateOf(c, 'ocupado');
    ws.getCell(`B${row}`).value = c.nombre;
    ws.getCell(`E${row}`).value = c.region;
    ws.getCell(`G${row}`).value = { formula: `COUNTIF(${bq},$B${row})`, result: tot };
    ws.getCell(`H${row}`).value = { formula: `COUNTIFS(${bq},$B${row},'Bahías'!$D$5:$D$${LAST},"Libre")`, result: lib };
    ws.getCell(`I${row}`).value = { formula: `COUNTIFS(${bq},$B${row},'Bahías'!$D$5:$D$${LAST},"Reservada")`, result: res };
    ws.getCell(`J${row}`).value = { formula: `COUNTIFS(${bq},$B${row},'Bahías'!$D$5:$D$${LAST},"Ocupada")`, result: occ };
    ws.getCell(`K${row}`).value = { formula: `IFERROR((I${row}+J${row})/G${row},0)`, result: tot ? (res + occ) / tot : 0 };
    ws.getCell(`K${row}`).numFmt = '0%';
    ws.getCell(`K${row}`).alignment = { vertical: 'middle', horizontal: 'center' };
  });
  totalRow(t2Total);
  ws.getCell(`B${t2Total}`).value = 'Total';
  const all = centers.reduce((a, c) => ({ t: a.t + c.slots.length, l: a.l + stateOf(c, 'libre'), r: a.r + stateOf(c, 'reservado'), o: a.o + stateOf(c, 'ocupado') }), { t: 0, l: 0, r: 0, o: 0 });
  [['G', all.t], ['H', all.l], ['I', all.r], ['J', all.o]].forEach(([col, val]) => {
    ws.getCell(`${col}${t2Total}`).value = { formula: `SUM(${col}${t2Start}:${col}${t2End})`, result: val };
    ws.getCell(`${col}${t2Total}`).alignment = { vertical: 'middle', horizontal: 'center' };
  });
  ws.getCell(`K${t2Total}`).value = { formula: `IFERROR((I${t2Total}+J${t2Total})/G${t2Total},0)`, result: all.t ? (all.r + all.o) / all.t : 0 };
  ws.getCell(`K${t2Total}`).numFmt = '0%';
  ws.getCell(`K${t2Total}`).alignment = { vertical: 'middle', horizontal: 'center' };
  ws.addConditionalFormatting({
    ref: `K${t2Start}:K${t2End}`,
    rules: [{ type: 'dataBar', priority: 2, gradient: false, minLength: 0, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }], color: { argb: 'FFF2B35E' } }]
  });

  /* Nota al pie */
  r = t2Total + 2;
  ws.mergeCells(`B${r}:M${r + 1}`);
  const note = ws.getCell(`B${r}`);
  note.value = 'Las cifras se calculan con fórmulas sobre las hojas Movimientos, Usuarios, Fila de espera y Bahías. "Estado actual de las bahías" es una foto del momento en que se generó el reporte.';
  note.font = { name: FONT, size: 9, italic: true, color: { argb: C.muted } };
  note.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
  printSetup(ws, null, false);

  wb.views = [{ x: 0, y: 0, width: 10000, height: 20000, firstSheet: 0, activeTab: 0, visibility: 'visible' }];
  return wb.xlsx.writeBuffer();
}

module.exports = { buildReport };
