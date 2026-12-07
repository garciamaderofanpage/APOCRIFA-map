// Biblioteca de misiones (favores, labores y odiseas): pestaña del menú Catálogo.
import { misiones, hexes, newId, ARCONTES_ID, Mision, TipoMision, ETIQUETA_TIPO } from "./state";
import { selectorSimple } from "./selector";
import { opcionesPatrones } from "./personas";

function usos(id: string): number {
  let n = 0;
  for (const h of hexes.values()) if (h.misiones.includes(id)) n++;
  return n;
}

export function renderMisiones(cont: HTMLElement, onChange: () => void) {
  cont.replaceChildren();
  const nueva = document.createElement("button");
  nueva.textContent = "+ Nueva misión";
  nueva.className = "nuevo";
  nueva.addEventListener("click", () => {
    const id = newId();
    misiones.set(id, { id, nombre: "Nueva misión", tipo: "favor", descripcion: "", creadorId: ARCONTES_ID });
    renderMisiones(cont, onChange);
    onChange();
  });
  cont.appendChild(nueva);
  for (const m of misiones.values()) cont.appendChild(fila(m, cont, onChange));
}

function fila(m: Mision, cont: HTMLElement, onChange: () => void): HTMLElement {
  const box = document.createElement("div");
  box.className = "amb";
  const top = document.createElement("div");
  top.className = "amb-top";

  const tipo = document.createElement("select");
  for (const [v, t] of Object.entries(ETIQUETA_TIPO)) {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = t;
    tipo.appendChild(o);
  }
  tipo.value = m.tipo;
  tipo.addEventListener("change", () => {
    m.tipo = tipo.value as TipoMision;
    onChange();
  });

  const nombre = document.createElement("input");
  nombre.type = "text";
  nombre.value = m.nombre;
  nombre.placeholder = "Nombre";
  nombre.addEventListener("input", () => {
    m.nombre = nombre.value;
    onChange();
  });

  const creador = selectorSimple(opcionesPatrones(), m.creadorId, null, (id) => {
    m.creadorId = id;
    onChange();
  });
  creador.title = "Patrón que la creó";

  const del = document.createElement("button");
  del.textContent = "✕";
  del.title = "Borrar misión";
  del.addEventListener("click", () => {
    const n = usos(m.id);
    const msg =
      n > 0
        ? `"${m.nombre}" está en ${n} casilla(s) y se quitará de todas.\n¿Borrar la misión?`
        : `¿Borrar la misión "${m.nombre}"?`;
    if (!confirm(msg)) return;
    for (const h of hexes.values()) h.misiones = h.misiones.filter((x) => x !== m.id);
    misiones.delete(m.id);
    renderMisiones(cont, onChange);
    onChange();
  });
  top.append(tipo, nombre, creador, del);

  const desc = document.createElement("textarea");
  desc.rows = 2;
  desc.placeholder = "Descripción";
  desc.value = m.descripcion;
  desc.addEventListener("input", () => {
    m.descripcion = desc.value;
    onChange();
  });

  const cuenta = document.createElement("div");
  cuenta.className = "cuenta";
  cuenta.textContent = `En ${usos(m.id)} casilla(s)`;

  box.append(top, desc, cuenta);
  return box;
}
