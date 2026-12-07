// Menú Catálogo: ventana con pestañas de Patrones, Campeones y Misiones.
import { renderPatrones, renderCampeones } from "./personas";
import { renderMisiones } from "./misiones";

type Pestana = "patrones" | "campeones" | "misiones";

const overlay = document.getElementById("catalogo") as HTMLDivElement;
const cuerpo = document.getElementById("cat-cuerpo") as HTMLDivElement;
const tabs = [...document.querySelectorAll<HTMLButtonElement>("#cat-tabs button")];

let actual: Pestana = "patrones";
let onChange: () => void = () => {};

function pintar() {
  for (const t of tabs) t.classList.toggle("activa", t.dataset.tab === actual);
  if (actual === "patrones") renderPatrones(cuerpo, onChange);
  else if (actual === "campeones") renderCampeones(cuerpo, onChange);
  else renderMisiones(cuerpo, onChange);
}

function cerrar() {
  overlay.hidden = true;
}

export function initCatalogo(cb: () => void) {
  onChange = cb;
  document.getElementById("abrir-catalogo")!.addEventListener("click", () => {
    overlay.hidden = false;
    pintar();
  });
  document.getElementById("cat-cerrar")!.addEventListener("click", cerrar);
  overlay.addEventListener("mousedown", (e) => {
    if (e.target === overlay) cerrar(); // clic en el fondo oscuro
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !overlay.hidden) cerrar();
  });
  for (const t of tabs) {
    t.addEventListener("click", () => {
      actual = t.dataset.tab as Pestana;
      pintar();
    });
  }
}

// Vuelve a pintar la pestaña abierta (por ejemplo, tras importar un mapa)
export function renderCatalogo() {
  if (!overlay.hidden) pintar();
}
