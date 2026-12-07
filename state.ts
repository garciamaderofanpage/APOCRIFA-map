// Datos del proyecto y guardado. No toca el DOM.

export interface Ambiente {
  id: string;
  nombre: string;
  color: string; // "#rrggbb"
  descripcion: string;
}

// Los arcontes existen siempre como un patrón más (el creador por defecto de todo)
export const ARCONTES_ID = "arcontes";

export interface Patron {
  id: string;
  nombre: string;
  keyword: string; // keyword principal
}

export interface Campeon {
  id: string;
  nombre: string;
  patronId: string | null;
}

export type TipoMision = "favor" | "labor" | "odisea";
export const ETIQUETA_TIPO: Record<TipoMision, string> = {
  favor: "Favor",
  labor: "Labor",
  odisea: "Odisea",
};

// Las misiones viven en su propia biblioteca; cada casilla guarda los ids de las que contiene.
export interface Mision {
  id: string;
  nombre: string;
  tipo: TipoMision;
  descripcion: string;
  creadorId: string | null; // patrón que la creó (arcontes por defecto)
}

// Propiedad privada de un campeón instalada en una casilla (edificio, obra, mecenazgo)
export interface Propiedad {
  id: string;
  nombre: string;
  descripcion: string;
  campeonId: string | null; // campeón dueño
}

export interface Escenario {
  nombre: string;
  descripcion: string;
  conexiones: string[]; // ids de otras casillas
  contenido: string;
}

// "oculta" = existe pero no es real (se revela al colocar una casilla adyacente)
export type Estado = "real" | "oculta";

export interface HexData {
  id: string; // estable: no cambia si la casilla se mueve
  q: number;
  r: number;
  ambienteId: string | null;
  escenario: Escenario | null;
  estado: Estado;
  oasis: boolean;
  errorRealidad: boolean;
  notas: string;
  misiones: string[]; // ids de misiones
  creadorId: string | null; // patrón creador (arcontes por defecto)
  propiedades: Propiedad[];
}

export const ambientes = new Map<string, Ambiente>(); // biblioteca de ambientes, por id
export const misiones = new Map<string, Mision>(); // biblioteca de misiones, por id
export const patrones = new Map<string, Patron>(); // catálogo de patrones, por id
export const campeones = new Map<string, Campeon>(); // catálogo de campeones, por id
export const hexes = new Map<string, HexData>(); // casillas creadas, por "q,r"

export function key(q: number, r: number): string {
  return `${q},${r}`;
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function asegurarArcontes() {
  if (!patrones.has(ARCONTES_ID)) {
    patrones.set(ARCONTES_ID, { id: ARCONTES_ID, nombre: "Arcontes", keyword: "" });
  }
}

export function nuevaCasilla(q: number, r: number, ambienteId: string | null): HexData {
  return {
    id: newId(),
    q,
    r,
    ambienteId,
    escenario: null,
    estado: "real",
    oasis: false,
    errorRealidad: false,
    notas: "",
    misiones: [],
    creadorId: ARCONTES_ID,
    propiedades: [],
  };
}

// Título: el nombre del escenario si existe; si no, el del ambiente
export function tituloDe(h: HexData): string {
  if (h.escenario?.nombre) return h.escenario.nombre;
  return (h.ambienteId ? ambientes.get(h.ambienteId)?.nombre : "") ?? "";
}

// Borra una casilla y quita las conexiones que otras tenían hacia ella
export function borrarCasilla(k: string) {
  const h = hexes.get(k);
  if (!h) return;
  hexes.delete(k);
  for (const o of hexes.values()) {
    if (o.escenario) o.escenario.conexiones = o.escenario.conexiones.filter((id) => id !== h.id);
  }
}

function leerEscenario(e: any): Escenario | null {
  if (!e || typeof e !== "object") return null;
  let contenido = String(e.contenido ?? "");
  let conexiones: string[] = [];
  if (Array.isArray(e.conexiones)) {
    conexiones = e.conexiones.filter((x: any) => typeof x === "string");
  } else if (typeof e.conexiones === "string" && e.conexiones.trim()) {
    // Formato anterior (texto libre): se conserva dentro del contenido para no perderlo
    contenido = (contenido ? contenido + "\n\n" : "") + "Conexiones (texto anterior): " + e.conexiones;
  }
  return {
    nombre: String(e.nombre ?? ""),
    descripcion: String(e.descripcion ?? ""),
    conexiones,
    contenido,
  };
}

const STORAGE_KEY = "rol-hex-mapa";

export function serialize(): string {
  return JSON.stringify({
    version: 4,
    ambientes: [...ambientes.values()],
    patrones: [...patrones.values()],
    campeones: [...campeones.values()],
    misiones: [...misiones.values()],
    hexes: [...hexes.values()],
  });
}

// Reemplaza todo con el contenido de un JSON. Devuelve false si no es válido.
// Acepta mapas de versiones anteriores.
export function loadFrom(text: string): boolean {
  try {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.hexes)) return false;

    const nextA = new Map<string, Ambiente>();
    for (const a of data.ambientes ?? []) {
      if (typeof a.id !== "string") return false;
      nextA.set(a.id, {
        id: a.id,
        nombre: String(a.nombre ?? ""),
        color: String(a.color ?? "#3a6ea5"),
        descripcion: String(a.descripcion ?? ""),
      });
    }

    const nextP = new Map<string, Patron>();
    for (const p of data.patrones ?? []) {
      if (typeof p.id !== "string") return false;
      nextP.set(p.id, { id: p.id, nombre: String(p.nombre ?? ""), keyword: String(p.keyword ?? "") });
    }
    if (!nextP.has(ARCONTES_ID)) nextP.set(ARCONTES_ID, { id: ARCONTES_ID, nombre: "Arcontes", keyword: "" });
    const creadorValido = (id: any): string => (typeof id === "string" && nextP.has(id) ? id : ARCONTES_ID);

    const nextC = new Map<string, Campeon>();
    for (const c of data.campeones ?? []) {
      if (typeof c.id !== "string") return false;
      nextC.set(c.id, {
        id: c.id,
        nombre: String(c.nombre ?? ""),
        patronId: typeof c.patronId === "string" && nextP.has(c.patronId) ? c.patronId : null,
      });
    }

    const nextM = new Map<string, Mision>();
    for (const m of data.misiones ?? []) {
      if (typeof m.id !== "string") return false;
      nextM.set(m.id, {
        id: m.id,
        nombre: String(m.nombre ?? ""),
        tipo: m.tipo === "labor" || m.tipo === "odisea" ? m.tipo : "favor",
        descripcion: String(m.descripcion ?? ""),
        creadorId: creadorValido(m.creadorId),
      });
    }

    const nextH = new Map<string, HexData>();
    const ids = new Set<string>();
    for (const h of data.hexes) {
      if (!Number.isInteger(h.q) || !Number.isInteger(h.r)) return false;
      let id = typeof h.id === "string" && h.id ? h.id : newId();
      while (ids.has(id)) id = newId();
      ids.add(id);
      nextH.set(key(h.q, h.r), {
        ...h,
        id,
        q: h.q,
        r: h.r,
        ambienteId: typeof h.ambienteId === "string" && nextA.has(h.ambienteId) ? h.ambienteId : null,
        escenario: leerEscenario(h.escenario),
        estado: h.estado === "oculta" ? "oculta" : "real",
        oasis: h.oasis === true,
        errorRealidad: h.errorRealidad === true,
        notas: String(h.notas ?? ""),
        misiones: Array.isArray(h.misiones) ? h.misiones.filter((x: any) => typeof x === "string" && nextM.has(x)) : [],
        creadorId: creadorValido(h.creadorId),
        propiedades: Array.isArray(h.propiedades)
          ? h.propiedades
              .filter((p: any) => p && typeof p === "object")
              .map((p: any) => ({
                id: typeof p.id === "string" && p.id ? p.id : newId(),
                nombre: String(p.nombre ?? ""),
                descripcion: String(p.descripcion ?? ""),
                campeonId: typeof p.campeonId === "string" && nextC.has(p.campeonId) ? p.campeonId : null,
              }))
          : [],
      });
    }
    // Quitar conexiones hacia casillas que no existen
    for (const h of nextH.values()) {
      if (h.escenario) h.escenario.conexiones = h.escenario.conexiones.filter((c) => ids.has(c) && c !== h.id);
    }

    ambientes.clear();
    nextA.forEach((v, k) => ambientes.set(k, v));
    patrones.clear();
    nextP.forEach((v, k) => patrones.set(k, v));
    campeones.clear();
    nextC.forEach((v, k) => campeones.set(k, v));
    misiones.clear();
    nextM.forEach((v, k) => misiones.set(k, v));
    hexes.clear();
    nextH.forEach((v, k) => hexes.set(k, v));
    return true;
  } catch {
    return false;
  }
}

// Respaldo automático en el navegador (se llama tras cada cambio)
export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, serialize());
  } catch {}
}

export function loadSaved() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) loadFrom(saved);
  } catch {}
  asegurarArcontes();
}
