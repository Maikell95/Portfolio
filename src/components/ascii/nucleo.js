// Piezas comunes de todas las escenas ASCII.

// Rampa de luminancia: de vacío a lleno. Es la "paleta" de todo el sitio y también se usa como adorno.
export const RAMPA = " .,:;-=+*xco0O#%&@";
export const FAMILIA = '"IBM Plex Mono", ui-monospace, "JetBrains Mono", Consolas, monospace';

export const movimientoReducido = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Color de una variable CSS (#rrggbb) como [r, g, b].
export const colorCss = (nombre) => {
  const h = getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
};

// Interpola una lista de paradas [posición, r, g, b] en n colores.
export const degradado = (paradas, n) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const v = i / (n - 1);
    let k = 0;
    while (k < paradas.length - 2 && v > paradas[k + 1][0]) k++;
    const [a, ...ca] = paradas[k];
    const [b, ...cb] = paradas[k + 1];
    const f = Math.max(0, Math.min(1, (v - a) / (b - a)));
    out.push(ca.map((x, j) => Math.round(x + (cb[j] - x) * f)));
  }
  return out;
};

// Bucle de animación que solo corre mientras el elemento está en pantalla y la pestaña visible.
// frame(ahora, dt) recibe dt en segundos (acotado). Devuelve la función para pararlo.
export const bucleVisible = (el, frame, margen = "60px") => {
  let raf = 0, enPantalla = false, vivo = true, tp = 0;
  const activo = () => vivo && enPantalla && !document.hidden;
  const paso = (ahora) => {
    raf = 0;
    if (!activo()) return;
    const dt = Math.min(0.05, Math.max(0, (ahora - tp) / 1000));
    tp = ahora;
    frame(ahora, dt);
    if (activo() && !raf) raf = requestAnimationFrame(paso);
  };
  const revisar = () => {
    if (activo() && !raf) {
      tp = performance.now();
      raf = requestAnimationFrame(paso);
    } else if (!activo() && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  const io = new IntersectionObserver(
    ([e]) => {
      enPantalla = e.isIntersecting;
      revisar();
    },
    { rootMargin: margen },
  );
  io.observe(el);
  document.addEventListener("visibilitychange", revisar);
  return () => {
    vivo = false;
    cancelAnimationFrame(raf);
    io.disconnect();
    document.removeEventListener("visibilitychange", revisar);
  };
};

// Espera a que la fuente mono esté cargada (si no, el atlas de glifos se mide con otra fuente).
export const fuenteLista = (px = 12) =>
  document.fonts?.load ? document.fonts.load(`${px}px "IBM Plex Mono"`).catch(() => {}) : Promise.resolve();
