// Catálogo de patrones y campeones (pestañas del menú Catálogo).
import { patrones, campeones, hexes, misiones, newId, ARCONTES_ID, Patron, Campeon } from "./state";
import { selectorSimple, Opcion } from "./selector";

// Opciones para listas desplegables (Arcontes siempre primero)
export function opcionesPatrones(incluirArcontes = true): Opcion[] {
  return [...patrones.values()]
    .filter((p) => incluirArcontes || p.id !== ARCONTES_ID)
    .map((p) => ({ id: p.id, texto: p.nombre || "(sin nombre)" }))
    .sort((a, b) => (a.id === ARCONTES_ID ? -1 : b.id === ARCONTES_ID ? 1 : a.texto.localeCompare(b.texto)));
}

export function opcionesCampeones(): Opcion[] {
  return [...campeones.values()]
    .map((c) => {
      const p = c.patronId ? patrones.get(c.patronId)?.nombre : undefined;
      return { id: c.id, texto: `${c.nombre || "(sin nombre)"}${p ? ` (${p})` : ""}` };
    })
    .sort((a, b) => a.texto.localeCompare(b.texto));
}

function boton(texto: string, cb: () => void, titulo = ""): HTMLButtonElement {
  const b = document.createElement("button");
  b.textContent = texto;
  b.title = titulo;
  b.addEventListener("click", cb);
  return b;
}

function texto(valor: string, placeholder: string, cb: (v: string) => void): HTMLInputElement {
  const i = document.createElement("input");
  i.type = "text";
  i.value = valor;
  i.placeholder = placeholder;
  i.addEventListener("input", () => cb(i.value));
  return i;
}

// ---------- Patrones ----------
export function renderPatrones(cont: HTMLElement, onChange: () => void) {
  cont.replaceChildren();
  const nuevo = boton("+ Nuevo patrón", () => {
    const id = newId();
    patrones.set(id, { id, nombre: "Nuevo patrón", keyword: "" });
    renderPatrones(cont, onChange);
    onChange();
  });
  nuevo.className = "nuevo";
  cont.appendChild(nuevo);
  for (const op of opcionesPatrones()) cont.appendChild(filaPatron(patrones.get(op.id)!, cont, onChange));
}

function filaPatron(p: Patron, cont: HTMLElement, onChange: () => void): HTMLElement {
  const nc = [...campeones.values()].filter((c) => c.patronId === p.id).length;
  const nh = [...hexes.values()].filter((h) => h.creadorId === p.id).length;
  const nm = [...misiones.values()].filter((m) => m.creadorId === p.id).length;

  const box = document.createElement("div");
  box.className = "amb";
  const top = document.createElement("div");
  top.className = "amb-top";

  const del = boton("✕", () => {
    if (nc + nh + nm > 0) {
      alert(
        `No se puede borrar "${p.nombre}": tiene ${nc} campeón(es), ${nh} casilla(s) y ${nm} misión(es) a su nombre.\nReasígnalos o bórralos primero.`
      );
      return;
    }
    if (!confirm(`¿Borrar el patrón "${p.nombre}"?`)) return;
    patrones.delete(p.id);
    renderPatrones(cont, onChange);
    onChange();
  }, p.id === ARCONTES_ID ? "Los arcontes no se pueden borrar" : "Borrar patrón");
  if (p.id === ARCONTES_ID) del.disabled = true;

  top.append(
    texto(p.nombre, "Nombre", (v) => ((p.nombre = v), onChange())),
    texto(p.keyword, "Keyword principal", (v) => ((p.keyword = v), onChange())),
    del
  );

  const cuenta = document.createElement("div");
  cuenta.className = "cuenta";
  cuenta.textContent = `${nc} campeón(es) · ${nh} casilla(s) creada(s) · ${nm} misión(es) creada(s)`;

  box.append(top, cuenta);
  return box;
}

// ---------- Campeones ----------
export function renderCampeones(cont: HTMLElement, onChange: () => void) {
  cont.replaceChildren();
  const nuevo = boton("+ Nuevo campeón", () => {
    const id = newId();
    campeones.set(id, { id, nombre: "Nuevo campeón", patronId: null });
    renderCampeones(cont, onChange);
    onChange();
  });
  nuevo.className = "nuevo";
  cont.appendChild(nuevo);
  for (const op of opcionesCampeones()) cont.appendChild(filaCampeon(campeones.get(op.id)!, cont, onChange));
}

function filaCampeon(c: Campeon, cont: HTMLElement, onChange: () => void): HTMLElement {
  let np = 0;
  for (const h of hexes.values()) for (const p of h.propiedades) if (p.campeonId === c.id) np++;

  const box = document.createElement("div");
  box.className = "amb";
  const top = document.createElement("div");
  top.className = "amb-top";

  const del = boton("✕", () => {
    const msg =
      np > 0
        ? `"${c.nombre}" es dueño de ${np} propiedad(es), que quedarán sin dueño.\n¿Borrar el campeón?`
        : `¿Borrar el campeón "${c.nombre}"?`;
    if (!confirm(msg)) return;
    for (const h of hexes.values()) for (const p of h.propiedades) if (p.campeonId === c.id) p.campeonId = null;
    campeones.delete(c.id);
    renderCampeones(cont, onChange);
    onChange();
  }, "Borrar campeón");

  top.append(
    texto(c.nombre, "Nombre", (v) => ((c.nombre = v), onChange())),
    selectorSimple(opcionesPatrones(false), c.patronId, "(sin patrón)", (id) => ((c.patronId = id), onChange())),
    del
  );

  const cuenta = document.createElement("div");
  cuenta.className = "cuenta";
  cuenta.textContent = `${np} propiedad(es)`;

  box.append(top, cuenta);
  return box;
}
