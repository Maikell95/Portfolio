import { movimientoReducido } from "./nucleo";

// =====================================================================
//  "El agujero escupe y traga": un único mecanismo para toda la web.
//  Cualquier bloque marcado con data-g se escribe letra a letra al entrar en pantalla
//  (sus caracteres llegan por la derecha, del lado del agujero, cada uno por su propia línea)
//  y, al salir, se deshace letra a letra hacia el borde izquierdo. Viajar en horizontal
//  evita que las letras crucen el texto que se está leyendo.
//
//  El contenido real nunca sale del DOM: aquí solo se le cambia la opacidad con dos clases
//  (g-dentro / g-fuera). Las partículas las dibuja el lienzo del agujero (el "sumidero"),
//  que se registra en gravedad.sumidero. Si no hay sumidero (sin WebGL), queda un fundido.
//  Con prefers-reduced-motion no se toca nada: todo está visible desde el principio.
// =====================================================================

export const gravedad = {
  sumidero: null, // { entra(el), sale(el) } lo pone AsciiBlackHole
  registrar(s) {
    this.sumidero = s;
    // con partículas, el contenido real espera a que lleguen antes de aparecer
    document.documentElement.style.setProperty("--g-espera", s ? "0.5s" : "0s");
  },
  entra(el, opciones) {
    if (el.classList.contains("g-dentro")) return;
    // El sumidero devuelve cuánto tardan sus letras en llegar y ensamblarse una a una:
    // el contenido real espera ese tiempo antes de fundirse con ellas. Se fija ANTES de
    // cambiar la clase para que la transición arranque ya con la espera correcta.
    const espera = this.sumidero?.entra(el, opciones);
    if (espera != null) el.style.setProperty("--g-espera", `${espera.toFixed(2)}s`);
    else el.style.removeProperty("--g-espera"); // sin partículas (pestaña oculta, sin WebGL): fundido normal
    el.classList.remove("g-fuera");
    el.classList.add("g-dentro");
  },
  sale(el, opciones) {
    if (el.classList.contains("g-fuera")) return;
    const estaba = el.classList.contains("g-dentro");
    // el lienzo pone su máscara ANTES del cambio de clase: el texto real sigue a la vista
    // (g-fuera + g-mascara = opaco) y se va borrando letra a letra mientras se despegan
    if (estaba) this.sumidero?.sale(el, opciones);
    el.classList.remove("g-dentro");
    el.classList.add("g-fuera");
  },
};

// Vigila todos los [data-g] (menos los data-g-manual, que gobierna quien los crea).
// Con histéresis, para que un bloque en el borde no salga y vuelva a entrar con un scroll mínimo:
// entra al tocar la franja central y solo sale cuando deja una franja más amplia (casi la pantalla).
// Si entran varios a la vez (p. ej. al cargar), van escalonados en orden de lectura.
// Devuelve la función de limpieza.
const ESCALON = 280; // ms entre bloques que entran juntos
export const observarGravedad = () => {
  if (movimientoReducido() || !("IntersectionObserver" in window)) return () => {};
  const vistos = new WeakSet();
  const pendientes = new Map(); // el -> temporizador de su entrada escalonada
  const ioEntra = new IntersectionObserver(
    (entradas) => {
      const nuevos = entradas.filter((e) => e.isIntersecting && !pendientes.has(e.target) && !e.target.classList.contains("g-dentro")).map((e) => e.target);
      nuevos.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      // escalonado solo entre los que entran juntos (no se acumula durante un scroll rápido)
      nuevos.forEach((el, k) => {
        pendientes.set(el, setTimeout(() => { pendientes.delete(el); gravedad.entra(el); }, k * ESCALON));
      });
    },
    { rootMargin: "-14% 0px -12% 0px" },
  );
  const ioSale = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (e.isIntersecting) continue;
        clearTimeout(pendientes.get(e.target));
        pendientes.delete(e.target);
        gravedad.sale(e.target);
      }
    },
    { rootMargin: "-8% 0px -2% 0px" },
  );
  const io = { observe: (el) => { ioEntra.observe(el); ioSale.observe(el); }, disconnect: () => { ioEntra.disconnect(); ioSale.disconnect(); } };
  const buscar = () => {
    document.querySelectorAll("[data-g]:not([data-g-manual])").forEach((el) => {
      if (vistos.has(el)) return;
      vistos.add(el);
      el.classList.add("g-fuera");
      io.observe(el);
    });
  };
  buscar();
  // el contenido cambia (filtros, idioma): los bloques nuevos también entran en el juego
  let pendiente = 0;
  const mo = new MutationObserver(() => {
    cancelAnimationFrame(pendiente);
    pendiente = requestAnimationFrame(buscar);
  });
  mo.observe(document.body, { childList: true, subtree: true });
  return () => {
    cancelAnimationFrame(pendiente);
    for (const t of pendientes.values()) clearTimeout(t);
    mo.disconnect();
    io.disconnect();
  };
};
