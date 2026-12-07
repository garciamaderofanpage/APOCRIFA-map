// Selector múltiple con buscador: elementos elegidos como etiquetas + lista filtrable para añadir.

export interface Opcion {
  id: string;
  texto: string;
}

// Lista desplegable simple. `vacio` es el texto de la opción "ninguno" (null = sin esa opción).
export function selectorSimple(
  opciones: Opcion[],
  valor: string | null,
  vacio: string | null,
  cb: (id: string | null) => void
): HTMLSelectElement {
  const s = document.createElement("select");
  if (vacio !== null) {
    const o = document.createElement("option");
    o.value = "";
    o.textContent = vacio;
    s.appendChild(o);
  }
  for (const op of opciones) {
    const o = document.createElement("option");
    o.value = op.id;
    o.textContent = op.texto;
    s.appendChild(o);
  }
  s.value = valor ?? "";
  s.addEventListener("change", () => cb(s.value || null));
  return s;
}

// Ignora tildes y mayúsculas al buscar
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// `seleccion` es el arreglo de ids que se modifica directamente; `opciones` se consulta al
// momento de pintar, así los nombres siempre están al día.
export function selectorMultiple(
  titulo: string,
  seleccion: string[],
  opciones: () => Opcion[],
  alCambiar: () => void
): HTMLElement {
  const box = document.createElement("div");
  box.className = "sel";

  const tit = document.createElement("span");
  tit.className = "titulo";
  tit.textContent = titulo;

  const chips = document.createElement("div");
  chips.className = "chips";

  const buscar = document.createElement("input");
  buscar.type = "text";
  buscar.placeholder = "Buscar para añadir…";

  const lista = document.createElement("div");
  lista.className = "sel-lista";
  lista.hidden = true;

  const candidatas = () => {
    const q = norm(buscar.value.trim());
    return opciones().filter((o) => !seleccion.includes(o.id) && norm(o.texto).includes(q));
  };

  const pintarChips = () => {
    chips.replaceChildren();
    const todas = opciones();
    for (const id of seleccion) {
      const o = todas.find((x) => x.id === id);
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.append(o ? o.texto : "(no disponible)");
      const x = document.createElement("button");
      x.type = "button";
      x.textContent = "✕";
      x.title = "Quitar";
      x.addEventListener("click", () => {
        seleccion.splice(seleccion.indexOf(id), 1);
        pintarChips();
        pintarLista();
        alCambiar();
      });
      chip.append(x);
      chips.appendChild(chip);
    }
  };

  const agregar = (id: string) => {
    seleccion.push(id);
    buscar.value = "";
    pintarChips();
    pintarLista();
    alCambiar();
  };

  const pintarLista = () => {
    lista.replaceChildren();
    const cand = candidatas();
    if (cand.length === 0) {
      const v = document.createElement("div");
      v.className = "sel-vacio";
      v.textContent = "Sin resultados";
      lista.appendChild(v);
      return;
    }
    for (const o of cand.slice(0, 50)) {
      const d = document.createElement("div");
      d.textContent = o.texto;
      // mousedown (no click) para que el campo no pierda el foco antes de elegir
      d.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        agregar(o.id);
      });
      lista.appendChild(d);
    }
    if (cand.length > 50) {
      const m = document.createElement("div");
      m.className = "sel-vacio";
      m.textContent = `…y ${cand.length - 50} más: escribe para filtrar`;
      lista.appendChild(m);
    }
  };

  buscar.addEventListener("focus", () => {
    lista.hidden = false;
    pintarLista();
  });
  buscar.addEventListener("input", () => {
    lista.hidden = false;
    pintarLista();
  });
  buscar.addEventListener("blur", () => {
    lista.hidden = true;
  });
  buscar.addEventListener("keydown", (e) => {
    if (e.key === "Escape") buscar.blur();
    if (e.key === "Enter") {
      e.preventDefault();
      const primera = candidatas()[0];
      if (primera) agregar(primera.id);
    }
  });

  pintarChips();
  box.append(tit, chips, buscar, lista);
  return box;
}
