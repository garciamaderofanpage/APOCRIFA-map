// Panel de la biblioteca de ambientes y selector al crear una casilla.
import { ambientes, hexes, newId, Ambiente } from "./state";

const lista = document.getElementById("lista") as HTMLDivElement;
let onChange: () => void = () => {};

export function initPanel(cb: () => void) {
  onChange = cb;
  document.getElementById("nuevo")!.addEventListener("click", () => {
    const id = newId();
    ambientes.set(id, { id, nombre: "Nuevo ambiente", color: "#3a6ea5", descripcion: "" });
    renderPanel();
    onChange();
  });
  renderPanel();
}

function usos(id: string): number {
  let n = 0;
  for (const h of hexes.values()) if (h.ambienteId === id) n++;
  return n;
}

// Reconstruye la lista (solo cuando cambia su estructura, para no perder el foco al escribir)
export function renderPanel() {
  lista.replaceChildren();
  for (const a of ambientes.values()) lista.appendChild(fila(a));
}

function fila(a: Ambiente): HTMLElement {
  const box = document.createElement("div");
  box.className = "amb";
  const top = document.createElement("div");
  top.className = "amb-top";

  const color = document.createElement("input");
  color.type = "color";
  color.value = a.color;
  color.addEventListener("input", () => {
    a.color = color.value;
    onChange();
  });

  const nombre = document.createElement("input");
  nombre.type = "text";
  nombre.value = a.nombre;
  nombre.addEventListener("input", () => {
    a.nombre = nombre.value;
    onChange();
  });

  const del = document.createElement("button");
  del.textContent = "✕";
  del.title = "Borrar ambiente";
  del.addEventListener("click", () => {
    const n = usos(a.id);
    if (n > 0) {
      alert(`No se puede borrar "${a.nombre}": lo usan ${n} casilla(s).`);
      return;
    }
    if (!confirm(`¿Borrar el ambiente "${a.nombre}"?`)) return;
    ambientes.delete(a.id);
    renderPanel();
    onChange();
  });
  top.append(color, nombre, del);

  const desc = document.createElement("textarea");
  desc.rows = 2;
  desc.placeholder = "Descripción";
  desc.value = a.descripcion;
  desc.addEventListener("input", () => {
    a.descripcion = desc.value;
    onChange();
  });

  box.append(top, desc);
  return box;
}

// ---------- Selector flotante ----------
let picker: HTMLDivElement | null = null;

function closePicker() {
  picker?.remove();
  picker = null;
  document.removeEventListener("mousedown", outside);
  document.removeEventListener("keydown", esc);
}
function outside(e: MouseEvent) {
  if (!picker || !picker.contains(e.target as Node)) closePicker();
}
function esc(e: KeyboardEvent) {
  if (e.key === "Escape") closePicker();
}

// Muestra la biblioteca junto al cursor; llama a cb con el id del ambiente elegido.
export function pickAmbiente(x: number, y: number, cb: (id: string) => void) {
  closePicker();
  const p = document.createElement("div");
  p.id = "picker";
  if (ambientes.size === 0) {
    p.textContent = "Primero crea un ambiente en el panel.";
  } else {
    for (const a of ambientes.values()) {
      const b = document.createElement("button");
      const sw = document.createElement("span");
      sw.className = "sw";
      sw.style.background = a.color;
      b.append(sw, a.nombre || "(sin nombre)");
      b.addEventListener("click", () => {
        closePicker();
        cb(a.id);
      });
      p.appendChild(b);
    }
  }
  document.body.appendChild(p);
  picker = p;
  const r = p.getBoundingClientRect();
  p.style.left = Math.max(0, Math.min(x, window.innerWidth - r.width - 8)) + "px";
  p.style.top = Math.max(0, Math.min(y, window.innerHeight - r.height - 8)) + "px";
  setTimeout(() => {
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", esc);
  });
}
