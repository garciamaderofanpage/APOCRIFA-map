import { SIZE, axialToPixel, pixelToAxial, hexCorners } from "./hex";
import {
  ambientes,
  misiones,
  campeones,
  patrones,
  hexes,
  key,
  save,
  serialize,
  loadFrom,
  loadSaved,
  nuevaCasilla,
  borrarCasilla,
  tituloDe,
  HexData,
} from "./state";
import { initPanel, renderPanel, pickAmbiente } from "./ambientes";
import { initEditor, showEditor, refreshOpciones } from "./casilla";
import { initCatalogo, renderCatalogo } from "./catalogo";

const canvas = document.getElementById("c") as HTMLCanvasElement;
const info = document.getElementById("info") as HTMLDivElement;
const ctx = canvas.getContext("2d")!;

// Cámara: pantalla = mundo * zoom + (x, y)
const cam = { x: 0, y: 0, zoom: 1 };
let hover: { q: number; r: number } | null = null;
let dragging = false;
let lastX = 0;
let lastY = 0;
let downX = 0;
let downY = 0;
let moving: { q: number; r: number } | null = null; // casilla que se está arrastrando
let selected: string | null = null; // clave "q,r" de la casilla seleccionada

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  if (cam.x === 0 && cam.y === 0) {
    cam.x = canvas.width / 2;
    cam.y = canvas.height / 2;
  }
  draw();
}

function screenToWorld(sx: number, sy: number) {
  return { x: (sx - cam.x) / cam.zoom, y: (sy - cam.y) / cam.zoom };
}

// ---------- Dibujo ----------
function colorDe(h: HexData): string {
  const a = h.ambienteId ? ambientes.get(h.ambienteId) : undefined;
  return a ? a.color : "#2a2f3a"; // gris neutro si no tiene ambiente
}

// Texto claro u oscuro según el brillo del fondo
function textoSobre(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#f2f4f8";
  const n = parseInt(m[1], 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 150 ? "#111" : "#f2f4f8";
}

function tracePath(q: number, r: number, scale = 1) {
  const { x, y } = axialToPixel(q, r);
  const pts = hexCorners(x, y).map((p) => ({ x: x + (p.x - x) * scale, y: y + (p.y - y) * scale }));
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 6; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function marca(x: number, y: number, letra: string, fondo: string) {
  ctx.beginPath();
  ctx.arc(x, y, SIZE * 0.14, 0, Math.PI * 2);
  ctx.fillStyle = fondo;
  ctx.fill();
  ctx.fillStyle = "#111";
  ctx.font = `bold ${SIZE * 0.18}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letra, x, y);
}

// Reparte un texto en líneas por palabras (con el tipo de letra ya configurado en ctx).
// Nunca parte una palabra: si una sola palabra no cabe en maxW, queda en su línea.
function envolver(texto: string, maxW: number): string[] {
  const lineas: string[] = [];
  let actual = "";
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const prueba = actual ? actual + " " + palabra : palabra;
    if (!actual || ctx.measureText(prueba).width <= maxW) {
      actual = prueba;
    } else {
      lineas.push(actual);
      actual = palabra;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

function dibujarHex(h: HexData, alpha: number) {
  const color = colorDe(h);
  const oculta = h.estado === "oculta";
  const { x, y } = axialToPixel(h.q, h.r);
  const a = oculta ? alpha * 0.55 : alpha;

  // Relleno y borde (punteado si la casilla está oculta)
  ctx.globalAlpha = a;
  tracePath(h.q, h.r);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = "#9aa4b8";
  if (oculta) ctx.setLineDash([6 / cam.zoom, 4 / cam.zoom]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Contorno interior si tiene escenario
  if (h.escenario) {
    ctx.globalAlpha = a * 0.7;
    ctx.lineWidth = 1.5 / cam.zoom;
    tracePath(h.q, h.r, 0.82);
    ctx.strokeStyle = textoSobre(color);
    ctx.stroke();
    ctx.lineWidth = 2 / cam.zoom;
    ctx.globalAlpha = a;
  }

  // Título
  const t = tituloDe(h);
  if (t) {
    // Se reparte en líneas por palabras; la letra se encoge solo lo necesario para que
    // ninguna palabra se parta y el bloque quepa dentro del hexágono
    const maxW = SIZE * 1.3;
    const maxAlto = SIZE * 1.3;
    let fs = SIZE * 0.3;
    let lineas: string[] = [];
    for (;;) {
      ctx.font = `${fs}px sans-serif`;
      lineas = envolver(t, maxW);
      const cabe = lineas.every((l) => ctx.measureText(l).width <= maxW) && lineas.length * fs * 1.15 <= maxAlto;
      if (cabe || fs <= 4) break;
      fs -= 0.5;
    }
    const alto = fs * 1.15;
    ctx.fillStyle = textoSobre(color);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    lineas.forEach((l, i) => ctx.fillText(l, x, y + (i - (lineas.length - 1) / 2) * alto));
  }

  // Marcas: oasis (O) abajo a la izquierda, error de realidad (!) abajo a la derecha
  if (h.oasis) marca(x - SIZE * 0.4, y + SIZE * 0.6, "O", "#4fd1c5");
  if (h.errorRealidad) marca(x + SIZE * 0.4, y + SIZE * 0.6, "!", "#ff5c7a");

  ctx.globalAlpha = 1;
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#14161b";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(cam.zoom, 0, 0, cam.zoom, cam.x, cam.y);
  ctx.lineWidth = 2 / cam.zoom;

  // Casillas creadas (la que se arrastra queda atenuada en su sitio original)
  for (const h of hexes.values()) {
    const esMovida = moving !== null && moving.q === h.q && moving.r === h.r;
    dibujarHex(h, esMovida ? 0.35 : 1);
  }

  // Contorno de la casilla seleccionada
  const sel = selected ? hexes.get(selected) : undefined;
  if (sel) {
    tracePath(sel.q, sel.r);
    ctx.lineWidth = 3.5 / cam.zoom;
    ctx.strokeStyle = "#6cb6ff";
    ctx.stroke();
    ctx.lineWidth = 2 / cam.zoom;
  }

  // Vista previa del destino al arrastrar: amarillo si es válido, rojo si está ocupado
  if (moving && hover) {
    const origen = hexes.get(key(moving.q, moving.r));
    const free = !hexes.has(key(hover.q, hover.r));
    tracePath(hover.q, hover.r);
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = origen ? colorDe(origen) : "#3a4052";
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = free ? "#ffe08a" : "#d9534f";
    ctx.stroke();
  }

  // Casilla bajo el cursor (solo si aún no existe): muestra su borde tenue
  if (hover && !moving && !hexes.has(key(hover.q, hover.r))) {
    tracePath(hover.q, hover.r);
    ctx.strokeStyle = "#4a5266";
    ctx.stroke();
  }
}

// Tras cualquier cambio de datos
function onChange() {
  save();
  draw();
}

function seleccionar(k: string | null) {
  selected = k;
  showEditor(k ? hexes.get(k) ?? null : null);
  draw();
}

// ---------- Interacción ----------
// Añadir casilla con doble clic: se elige el ambiente desde la biblioteca
canvas.addEventListener("dblclick", (e) => {
  const wpos = screenToWorld(e.clientX, e.clientY);
  const h = pixelToAxial(wpos.x, wpos.y);
  if (hexes.has(key(h.q, h.r))) return;
  pickAmbiente(e.clientX, e.clientY, (ambienteId) => {
    if (hexes.has(key(h.q, h.r))) return;
    hexes.set(key(h.q, h.r), nuevaCasilla(h.q, h.r, ambienteId));
    save();
    seleccionar(key(h.q, h.r));
  });
});

canvas.addEventListener("mousedown", (e) => {
  if (e.button !== 0) return;
  downX = e.clientX;
  downY = e.clientY;
  const wpos = screenToWorld(e.clientX, e.clientY);
  const h = pixelToAxial(wpos.x, wpos.y);
  if (hexes.has(key(h.q, h.r))) {
    moving = h; // clic sostenido sobre una casilla: moverla
  } else {
    dragging = true; // clic sostenido sobre vacío: mover el mapa
    lastX = e.clientX;
    lastY = e.clientY;
  }
  canvas.style.cursor = "grabbing";
  draw();
});

window.addEventListener("mouseup", (e) => {
  const sinMover = Math.hypot(e.clientX - downX, e.clientY - downY) < 4;
  let nuevaSel: string | null | undefined = undefined; // undefined = no cambiar selección

  if (moving) {
    if (hover && hover.q === moving.q && hover.r === moving.r) {
      nuevaSel = key(moving.q, moving.r); // clic sobre la casilla: seleccionarla
    } else if (hover && !hexes.has(key(hover.q, hover.r))) {
      const data = hexes.get(key(moving.q, moving.r))!;
      hexes.delete(key(moving.q, moving.r));
      hexes.set(key(hover.q, hover.r), { ...data, q: hover.q, r: hover.r });
      save();
      nuevaSel = key(hover.q, hover.r); // la selección sigue a la casilla movida
    }
  } else if (dragging && sinMover && e.target === canvas) {
    nuevaSel = null; // clic en vacío: deseleccionar
  }

  moving = null;
  dragging = false;
  canvas.style.cursor = "grab";
  if (nuevaSel !== undefined) seleccionar(nuevaSel);
  else draw();
});

window.addEventListener("mousemove", (e) => {
  if (dragging) {
    cam.x += e.clientX - lastX;
    cam.y += e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
  }
  if (e.target === canvas) {
    const wpos = screenToWorld(e.clientX, e.clientY);
    hover = pixelToAxial(wpos.x, wpos.y);
    info.textContent = `q=${hover.q}, r=${hover.r} · zoom ${cam.zoom.toFixed(2)}`;
  } else {
    hover = null; // el cursor está sobre un panel u otro elemento
  }
  draw();
});

// Borrar con Supr, siempre pidiendo confirmación
window.addEventListener("keydown", (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return; // editando en un panel
  if (e.key !== "Delete" || moving || !hover) return;
  const k = key(hover.q, hover.r);
  if (!hexes.has(k)) return;
  if (confirm(`¿Borrar la casilla (${hover.q}, ${hover.r})?\nEsta acción no se puede deshacer.`)) {
    borrarCasilla(k);
    save();
    if (selected === k) seleccionar(null);
    else draw();
  }
});

// Zoom hacia el cursor
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    const before = screenToWorld(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    cam.zoom = Math.min(4, Math.max(0.2, cam.zoom * factor));
    cam.x = e.clientX - before.x * cam.zoom;
    cam.y = e.clientY - before.y * cam.zoom;
    draw();
  },
  { passive: false }
);

// ---------- Exportar / importar ----------
document.getElementById("export")!.addEventListener("click", () => {
  const blob = new Blob([serialize()], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "mapa.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

const fileInput = document.getElementById("file") as HTMLInputElement;
document.getElementById("import")!.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  fileInput.value = "";
  if (!file) return;
  if ((hexes.size > 0 || ambientes.size > 0 || misiones.size > 0 || campeones.size > 0 || patrones.size > 1) && !confirm("Importar reemplazará el mapa actual. ¿Continuar?")) return;
  if (!loadFrom(await file.text())) {
    alert("El archivo no es un mapa válido.");
    return;
  }
  renderPanel();
  renderCatalogo();
  save();
  seleccionar(null);
});

// ---------- Inicio ----------
loadSaved();
initPanel(() => {
  onChange();
  refreshOpciones(); // un renombre de ambiente se refleja en la lista del editor
});
initCatalogo(() => {
  onChange();
  refreshOpciones(); // renombres o borrados en el catálogo se reflejan en el editor
});
initEditor(onChange, () => seleccionar(null));
window.addEventListener("resize", resize);
resize();
