// Panel de edición de la casilla seleccionada.
import { ambientes, hexes, misiones, newId, tituloDe, ETIQUETA_TIPO, HexData, Estado } from "./state";
import { selectorMultiple, selectorSimple, Opcion } from "./selector";
import { opcionesPatrones, opcionesCampeones } from "./personas";

const ed = document.getElementById("editor") as HTMLDivElement;
const titulo = document.getElementById("editor-titulo") as HTMLHeadingElement;
const cuerpo = document.getElementById("editor-cuerpo") as HTMLDivElement;

let onChange: () => void = () => {};
let actual: HexData | null = null;

export function initEditor(cb: () => void, alCerrar: () => void) {
  onChange = cb;
  document.getElementById("editor-cerrar")!.addEventListener("click", alCerrar);
}

// ---------- Ayudas para construir campos ----------
function etiquetado(texto: string, el: HTMLElement): HTMLElement {
  const l = document.createElement("label");
  const s = document.createElement("span");
  s.textContent = texto;
  l.append(s, el);
  return l;
}

function input(valor: string, cb: (v: string) => void): HTMLInputElement {
  const i = document.createElement("input");
  i.type = "text";
  i.value = valor;
  i.addEventListener("input", () => cb(i.value));
  return i;
}

function area(valor: string, filas: number, cb: (v: string) => void): HTMLTextAreaElement {
  const a = document.createElement("textarea");
  a.rows = filas;
  a.value = valor;
  a.addEventListener("input", () => cb(a.value));
  return a;
}

function checkbox(texto: string, valor: boolean, cb: (v: boolean) => void): HTMLElement {
  const l = document.createElement("label");
  l.className = "chk";
  const i = document.createElement("input");
  i.type = "checkbox";
  i.checked = valor;
  i.addEventListener("change", () => cb(i.checked));
  l.append(i, texto);
  return l;
}

// ---------- Opciones para los selectores ----------
function opcionesCasillas(h: HexData): Opcion[] {
  return [...hexes.values()]
    .filter((o) => o.id !== h.id)
    .map((o) => ({ id: o.id, texto: `${tituloDe(o) || "(sin título)"} (${o.q}, ${o.r})` }))
    .sort((a, b) => a.texto.localeCompare(b.texto));
}

function opcionesMisiones(): Opcion[] {
  return [...misiones.values()]
    .map((m) => ({ id: m.id, texto: `${ETIQUETA_TIPO[m.tipo]} · ${m.nombre || "(sin nombre)"}` }))
    .sort((a, b) => a.texto.localeCompare(b.texto));
}

// Se llama cuando cambian las bibliotecas o el catálogo: reconstruye el panel
export function refreshOpciones() {
  if (actual) showEditor(actual);
}

// ---------- Escenario ----------
function bloqueEscenario(h: HexData): HTMLElement {
  const fs = document.createElement("fieldset");
  const lg = document.createElement("legend");
  lg.textContent = "Escenario";
  fs.appendChild(lg);

  const detalle = document.createElement("div");
  const pintar = () => {
    detalle.replaceChildren();
    const e = h.escenario;
    if (!e) return;
    detalle.append(
      etiquetado("Nombre", input(e.nombre, (v) => ((e.nombre = v), onChange()))),
      etiquetado("Descripción", area(e.descripcion, 3, (v) => ((e.descripcion = v), onChange()))),
      selectorMultiple("Conexiones", e.conexiones, () => opcionesCasillas(h), onChange),
      etiquetado("Contenido", area(e.contenido, 3, (v) => ((e.contenido = v), onChange())))
    );
  };

  const fila = document.createElement("label");
  fila.className = "chk";
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = h.escenario !== null;
  cb.addEventListener("change", () => {
    if (cb.checked) {
      h.escenario = { nombre: "", descripcion: "", conexiones: [], contenido: "" };
    } else {
      const e = h.escenario;
      const tieneDatos = e && (e.nombre || e.descripcion || e.contenido || e.conexiones.length > 0);
      if (tieneDatos && !confirm("Quitar el escenario borrará su nombre, descripción, conexiones y contenido. ¿Continuar?")) {
        cb.checked = true;
        return;
      }
      h.escenario = null;
    }
    pintar();
    onChange();
  });
  fila.append(cb, "Tiene escenario");

  fs.append(fila, detalle);
  pintar();
  return fs;
}

// ---------- Propiedades (edificios de los campeones) ----------
function bloquePropiedades(h: HexData): HTMLElement {
  const fs = document.createElement("fieldset");
  const lg = document.createElement("legend");
  lg.textContent = "Propiedades";
  fs.appendChild(lg);

  const lista = document.createElement("div");
  const pintar = () => {
    lista.replaceChildren();
    for (const p of h.propiedades) {
      const fila = document.createElement("div");
      fila.className = "prop";

      const top = document.createElement("div");
      top.className = "prop-top";
      const nombre = input(p.nombre, (v) => ((p.nombre = v), onChange()));
      nombre.placeholder = "Nombre del edificio u obra";
      const del = document.createElement("button");
      del.type = "button";
      del.textContent = "✕";
      del.title = "Quitar propiedad";
      del.addEventListener("click", () => {
        if (!confirm(`¿Quitar la propiedad "${p.nombre || "(sin nombre)"}"?`)) return;
        h.propiedades.splice(h.propiedades.indexOf(p), 1);
        pintar();
        onChange();
      });
      top.append(nombre, del);

      const dueno = selectorSimple(opcionesCampeones(), p.campeonId, "(sin dueño)", (id) => ((p.campeonId = id), onChange()));
      const desc = area(p.descripcion, 2, (v) => ((p.descripcion = v), onChange()));
      desc.placeholder = "Descripción";

      fila.append(top, etiquetado("Campeón dueño", dueno), desc);
      lista.appendChild(fila);
    }
  };

  const nueva = document.createElement("button");
  nueva.type = "button";
  nueva.textContent = "+ Añadir propiedad";
  nueva.addEventListener("click", () => {
    h.propiedades.push({ id: newId(), nombre: "", descripcion: "", campeonId: null });
    pintar();
    onChange();
  });

  fs.append(lista, nueva);
  pintar();
  return fs;
}

// ---------- Panel ----------
function llenarAmbientes(sel: HTMLSelectElement, h: HexData) {
  const vacio = document.createElement("option");
  vacio.value = "";
  vacio.textContent = "(sin ambiente)";
  sel.appendChild(vacio);
  for (const a of ambientes.values()) {
    const o = document.createElement("option");
    o.value = a.id;
    o.textContent = a.nombre || "(sin nombre)";
    sel.appendChild(o);
  }
  sel.value = h.ambienteId ?? "";
}

export function showEditor(h: HexData | null) {
  actual = h;
  cuerpo.replaceChildren();
  if (!h) {
    ed.hidden = true;
    return;
  }
  ed.hidden = false;
  titulo.textContent = `Casilla (${h.q}, ${h.r})`;

  const selAmb = document.createElement("select");
  llenarAmbientes(selAmb, h);
  selAmb.addEventListener("change", () => {
    h.ambienteId = selAmb.value || null;
    onChange();
  });

  const estado = document.createElement("select");
  for (const [v, t] of [
    ["real", "Real"],
    ["oculta", "Oculta (existe, pero no es real)"],
  ]) {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = t;
    estado.appendChild(o);
  }
  estado.value = h.estado;
  estado.addEventListener("change", () => {
    h.estado = estado.value as Estado;
    onChange();
  });

  const creador = selectorSimple(opcionesPatrones(), h.creadorId, null, (id) => ((h.creadorId = id), onChange()));

  cuerpo.append(
    etiquetado("Ambiente", selAmb),
    etiquetado("Creada por", creador),
    etiquetado("Estado", estado),
    checkbox("Oasis", h.oasis, (v) => ((h.oasis = v), onChange())),
    checkbox("Error de realidad", h.errorRealidad, (v) => ((h.errorRealidad = v), onChange())),
    bloqueEscenario(h),
    bloquePropiedades(h),
    selectorMultiple("Misiones", h.misiones, opcionesMisiones, onChange),
    etiquetado("Notas", area(h.notas, 4, (v) => ((h.notas = v), onChange())))
  );
}
