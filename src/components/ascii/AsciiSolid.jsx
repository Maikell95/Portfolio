import { useEffect, useRef } from "react";
import { RAMPA, bucleVisible, fuenteLista, movimientoReducido } from "./nucleo";
import { crearTerminal } from "./terminal";

// =====================================================================
//  Cuerpos del espacio dibujados con caracteres: cada celda lanza un rayo contra una forma
//  descrita por una función de distancia (SDF) y la luz elige el carácter.
//  Entre dos formas se interpola la distancia, así que una se funde en la otra.
//
//  Props:
//    formas   nombres de las formas disponibles (ver FORMAS)
//    activa   índice de la forma que se muestra; al cambiar, hace morph
//    fontSize tamaño del carácter en px
// =====================================================================

const ORO = [212, 169, 74], MORADO = [139, 92, 246], BLANCO = [236, 232, 242];

// Coordenadas locales de la forma: inclinación fija hacia la cámara y giro sobre su propio eje.
let tx = 0, ty = 0, tz = 0;
const girar = (S, x, y, z) => {
  const y1 = y * S.cp - z * S.sp, z1 = y * S.sp + z * S.cp;
  tx = x * S.cy - z1 * S.sy;
  ty = y1;
  tz = x * S.sy + z1 * S.cy;
};
const orientar = (S, yaw, pitch) => {
  S.cy = Math.cos(yaw); S.sy = Math.sin(yaw);
  S.cp = Math.cos(pitch); S.sp = Math.sin(pitch);
};

const FORMAS = {
  // Webs: un planeta con anillos.
  planeta: {
    color: MORADO, color2: ORO,
    prep(T) { orientar(this, T * 0.35, 0.36); },
    d(x, y, z) {
      girar(this, x, y, z);
      const q = Math.hypot(tx, tz);
      return Math.min(Math.hypot(x, y, z) - 1.0, Math.max(Math.abs(ty) - 0.035, Math.abs(q - 1.66) - 0.34) * 0.9);
    },
    luz(x, y, z, l) {
      girar(this, x, y, z);
      const q = Math.hypot(tx, tz);
      if (Math.hypot(x, y, z) > 1.1) {
        // anillos: muchas bandas finas, la división de Cassini y la sombra del planeta sobre ellos
        if (Math.abs(q - 1.58) < 0.045) return 0.06;
        let b = 0.28 + 0.5 * l + 0.12 * Math.sin(q * 34) + 0.07 * Math.sin(q * 77 + 1.3);
        if (Math.abs(q - 1.86) < 0.018) b *= 0.45; // división de Encke
        const tca = -(x * LUZ[0] + y * LUZ[1] + z * LUZ[2]);
        if (tca > 0 && Math.hypot(x + LUZ[0] * tca, y + LUZ[1] * tca, z + LUZ[2] * tca) < 1.0) b *= 0.28;
        return b;
      }
      // atmósfera: bandas de nubes turbulentas y una gran tormenta ovalada
      let b = l * (0.66 + 0.2 * Math.sin(ty * 9 + Math.sin(tx * 3 + tz * 2) * 0.9) + 0.14 * Math.sin(ty * 23 + tx * 2));
      const sd = Math.hypot(tx - 0.8, (ty + 0.32) * 1.9, tz - 0.46);
      if (sd < 0.26) b = b * 0.55 + 0.4 * (1 - sd / 0.26) * (0.5 + 0.5 * l);
      return b;
    },
    tinte(x, y, z) {
      if (Math.hypot(x, y, z) > 1.1) return 1;
      girar(this, x, y, z);
      const sd = Math.hypot(tx - 0.8, (ty + 0.32) * 1.9, tz - 0.46);
      return sd < 0.26 ? 0.85 * (1 - sd / 0.26) : 0.12 * (0.5 + 0.5 * Math.sin(ty * 9));
    },
  },
  // APIs: un sistema orbital, tres mundos alrededor de una estrella, cada uno a su ritmo (Kepler).
  orbital: {
    color: ORO, color2: MORADO,
    radios: [0.9, 1.35, 1.82], tam: [0.15, 0.22, 0.17], pos: new Float64Array(6),
    ang: new Float64Array(3),
    prep(T) {
      this.T = T;
      orientar(this, 0.3, 0.5);
      for (let i = 0; i < 3; i++) {
        const a = (T * 1.5) / Math.pow(this.radios[i], 1.5) + i * 2.1;
        this.ang[i] = a;
        this.pos[i * 2] = Math.cos(a) * this.radios[i];
        this.pos[i * 2 + 1] = Math.sin(a) * this.radios[i];
      }
    },
    d(x, y, z) {
      girar(this, x, y, z);
      const q = Math.hypot(tx, tz);
      let d = Math.hypot(x, y, z) - 0.42;
      for (let i = 0; i < 3; i++) {
        d = Math.min(d, Math.hypot(tx - this.pos[i * 2], ty, tz - this.pos[i * 2 + 1]) - this.tam[i]);
        d = Math.min(d, Math.hypot(q - this.radios[i], ty) - 0.022); // la órbita
      }
      return d;
    },
    mundo(x, y, z) {
      girar(this, x, y, z);
      for (let i = 0; i < 3; i++) if (Math.hypot(tx - this.pos[i * 2], ty, tz - this.pos[i * 2 + 1]) < this.tam[i] + 0.04) return true;
      return false;
    },
    luz(x, y, z, l) {
      if (Math.hypot(x, y, z) < 0.5) {
        // la estrella: granulación que hierve
        const T = this.T;
        return 0.8 + 0.2 * Math.sin(x * 17 + T * 1.3) * Math.sin(y * 15 - T) * Math.sin(z * 13 + T * 0.7);
      }
      if (this.mundo(x, y, z)) return 0.25 + l * 0.75;
      // órbita: una estela que se apaga detrás de cada mundo
      girar(this, x, y, z);
      const q = Math.hypot(tx, tz), th = Math.atan2(tz, tx);
      let i = 0, mejor = 9;
      for (let k = 0; k < 3; k++) { const dq = Math.abs(q - this.radios[k]); if (dq < mejor) { mejor = dq; i = k; } }
      let da = (this.ang[i] - th) % (Math.PI * 2);
      if (da < 0) da += Math.PI * 2;
      return 0.1 + 0.62 * Math.exp(-da * 1.6);
    },
    tinte(x, y, z) { return Math.hypot(x, y, z) > 0.5 && this.mundo(x, y, z) ? 1 : 0; },
  },
  // Automatizaciones: un púlsar. Gira solo y barre el espacio con sus dos haces, como un faro.
  pulsar: {
    color: MORADO, color2: BLANCO,
    prep(T) { this.T = T; orientar(this, T * 1.3, 0.3); },
    d(x, y, z) {
      girar(this, x, y, z);
      // eje de los haces, inclinado respecto al eje de giro
      const h = tx * 0.5 + ty * 0.866, px = tx - 0.5 * h, py = ty - 0.866 * h;
      const haz = Math.max(Math.hypot(px, py, tz) - (0.05 + 0.15 * Math.abs(h)), Math.abs(h) - 1.95) * 0.85;
      const disco = Math.hypot(Math.hypot(tx, tz) - 0.95, ty) - 0.04;
      return Math.min(Math.hypot(x, y, z) - 0.48, haz, disco);
    },
    luz(x, y, z, l) {
      const r = Math.hypot(x, y, z);
      if (r < 0.54) return 1;
      girar(this, x, y, z);
      if (Math.abs(ty) < 0.07 && Math.abs(Math.hypot(tx, tz) - 0.95) < 0.07) return 0.2;
      // el haz se apaga al alejarse y lleva pulsos de radiación que viajan hacia fuera
      const h = Math.abs(tx * 0.5 + ty * 0.866);
      return Math.max(0.12, 0.95 - r * 0.42) * (0.55 + 0.25 * l + 0.3 * Math.max(0, Math.sin(h * 14 - this.T * 9)));
    },
    tinte(x, y, z) { return Math.hypot(x, y, z) < 0.54 ? 1 : 0; },
  },
  // Servicios dedicados: un cometa, con su cola de polvo y su cola de iones.
  cometa: {
    color: ORO, color2: MORADO,
    prep(T) { this.T = T; orientar(this, Math.sin(T * 0.3) * 0.35, 0.12); },
    cola(ux, uy, largo, r0, onda) {
      const px = tx + 1.25, py = ty - 0.6;
      const h = Math.max(0, Math.min(largo, px * ux + py * uy));
      const w = Math.sin(h * 3 - this.T * 2) * onda * h;
      return Math.hypot(px - ux * h + uy * w, py - uy * h - ux * w, tz) - (r0 * (1 - h / largo) + 0.015);
    },
    d(x, y, z) {
      girar(this, x, y, z);
      return Math.min(Math.hypot(tx + 1.25, ty - 0.6, tz) - 0.4, this.cola(0.93, -0.37, 2.75, 0.36, 0.07) * 0.8, this.cola(0.995, -0.1, 2.9, 0.1, 0.02) * 0.8);
    },
    lejos(x, y, z) { girar(this, x, y, z); return Math.min(1, Math.hypot(tx + 1.25, ty - 0.6, tz) / 2.6); },
    luz(x, y, z, l) { const m = this.lejos(x, y, z); return m < 0.17 ? 0.35 + l * 0.65 : Math.max(0.1, (0.85 - m * 0.8) * (0.55 + 0.45 * l)); },
    tinte(x, y, z) { return Math.max(0, this.lejos(x, y, z) * 1.3 - 0.2); },
  },
  // Sobre mí: un planeta al que le falta un octante. Se le ven las capas y el núcleo.
  corte: {
    color: MORADO, color2: ORO,
    prep(T) { orientar(this, 0.62 + Math.sin(T * 0.3) * 0.32, 0.32); },
    d(x, y, z) {
      girar(this, x, y, z);
      const r = Math.hypot(x, y, z);
      return Math.min(Math.max(r - 1.6, Math.min(tx, ty, -tz)), r - 0.62);
    },
    luz(x, y, z, l) {
      const r = Math.hypot(x, y, z);
      if (r < 0.66) return 1; // núcleo
      if (r < 1.57) return 0.3 + 0.22 * ((r / 0.235) & 1) + 0.25 * l; // capas del manto, en el corte
      girar(this, x, y, z);
      // corteza: continentes y mares, con casquetes en los polos
      const c = Math.sin(tx * 3.1 + Math.sin(ty * 4.3 + tz * 2.7) * 1.4) + 0.6 * Math.sin(tz * 5.3 - tx * 2.1);
      const polo = Math.abs(ty) > 1.32 ? 0.25 : 0;
      return l * ((c > 0.25 ? 0.95 : 0.55) + 0.08 * Math.sin(tx * 21 + ty * 17) + polo);
    },
    tinte(x, y, z) { const r = Math.hypot(x, y, z); return r < 1.57 ? 1 - (r / 1.57) * 0.75 : 0; },
  },
};

const DIST = 6, FOC = 2.4, RB = 2.08; // cámara y esfera envolvente
const HALO = 0.12; // distancia a la que la forma aún desprende un halo de luz
const hashC = (c, r) => { const h = Math.sin(c * 91.7 + r * 37.3) * 43758.5453; return h - Math.floor(h); };
const LUZ = (() => { const v = [-0.5, 0.75, -0.6], n = Math.hypot(...v); return v.map((c) => c / n); })();
const NR = RAMPA.length;

const AsciiSolid = ({ formas = ["corte"], activa = 0, fontSize = 11, className = "" }) => {
  const ref = useRef(null);
  const api = useRef(null);
  const activaRef = useRef(activa);
  activaRef.current = activa;

  useEffect(() => {
    const cv = ref.current;
    // Arranque diferido: crear el contexto WebGL y el atlas de glifos cuesta ~60 ms. No se hace
    // al cargar (competiría con la portada) ni al llegar a la sección (sería un tirón en pleno
    // scroll), sino en el primer momento ocioso tras la carga; si el usuario llega antes, entonces.
    let limpiar = null, idle = 0, reloj = 0;
    const arrancar = () => {
      if (limpiar) return;
      io.disconnect(); clearTimeout(reloj);
      if (idle && "cancelIdleCallback" in window) cancelIdleCallback(idle);
      limpiar = iniciar(cv) || (() => {});
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) arrancar(); }, { rootMargin: "300px 0px" });
    io.observe(cv);
    reloj = setTimeout(() => {
      idle = "requestIdleCallback" in window ? requestIdleCallback(arrancar, { timeout: 4000 }) : setTimeout(arrancar, 0);
    }, 3500);
    return () => { io.disconnect(); clearTimeout(reloj); if (idle && "cancelIdleCallback" in window) cancelIdleCallback(idle); limpiar?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontSize, formas.join()]);

  const iniciar = (cv) => {
    const term = crearTerminal(cv);
    if (!term) return null;
    const activa = activaRef.current;
    const quieto = movimientoReducido();
    const lista = formas.map((n) => FORMAS[n]);
    let W = 0, H = 0, cw = 6, ch = 13, escala = 100, celdas = null;
    let de = lista[activa] || lista[0], a = de, f = 1, cola = null;
    let T = quieto ? 2.2 : Math.random() * 20;

    let e = 1; // morph suavizado
    const mapa = (x, y, z) => (e >= 1 ? a.d(x, y, z) : de.d(x, y, z) * (1 - e) + a.d(x, y, z) * e);

    const medir = () => {
      if (!term.medir(fontSize, true)) return false;
      ({ W, H, cw, ch, celdas } = term);
      escala = Math.min(cv.clientHeight, cv.clientWidth * 0.85) / 1.52;
      return true;
    };

    // par: 0 o 1 pinta solo las filas de esa paridad (entrelazado: medio trabajo por fotograma);
    // sin argumento pinta todas (primera imagen, cambio de tamaño, movimiento reducido).
    const pintar = (par = -1) => {
      if (!celdas) return;
      e = f * f * (3 - 2 * f);
      de.prep(T); a.prep(T);
      if (par < 0) celdas.fill(0);
      const c0 = de.color, c1 = a.color;
      const hR = c0[0] + (c1[0] - c0[0]) * e, hG = c0[1] + (c1[1] - c0[1]) * e, hB = c0[2] + (c1[2] - c0[2]) * e;
      // estrellas del panel: titilan detrás de la figura
      const estrella = (r, c) => {
        const hs = hashC(c, r);
        if (hs < 0.972) return;
        const b = ((hs - 0.972) / 0.028) * (0.55 + 0.45 * Math.sin(T * 1.7 + hs * 90));
        const m = 0.18 + 0.5 * b;
        celdas[r * W + c] = ((b > 0.7 ? 7 : b > 0.4 ? 3 : 1) | ((236 * m) << 8) | ((232 * m) << 16) | ((250 * m) << 24)) >>> 0;
      };
      for (let r = par < 0 ? 0 : par; r < H; r += par < 0 ? 1 : 2) {
        if (par >= 0) celdas.fill(0, r * W, r * W + W);
        const py = ((H / 2 - (r + 0.5)) * ch) / escala;
        for (let c = 0; c < W; c++) {
          const px = ((c + 0.5 - W / 2) * cw) / escala;
          let dx = px, dy = py, dz = FOC;
          const n = Math.hypot(dx, dy, dz);
          dx /= n; dy /= n; dz /= n;
          // esfera envolvente: fuera de ella no hay nada que marchar
          const b = -DIST * dz, disc = b * b - (DIST * DIST - RB * RB);
          if (disc < 0) { estrella(r, c); continue; }
          const raiz = Math.sqrt(disc), fin = -b + raiz;
          let t = -b - raiz, hit = false, md = 9;
          for (let i = 0; i < 60; i++) {
            const d = mapa(dx * t, dy * t, -DIST + dz * t);
            if (d < md) md = d;
            if (d < 0.005) { hit = true; break; }
            t += d * 0.82;
            if (t > fin) break;
          }
          if (!hit) {
            // halo: la luz que se escapa alrededor de la forma (atmósfera, corona, coma)
            if (md < HALO) {
              const it = (1 - md / HALO) ** 2;
              const m = 0.14 + 0.4 * it;
              celdas[r * W + c] = (Math.max(1, Math.min(3, (it * 4) | 0)) | ((hR * m) << 8) | ((hG * m) << 16) | ((hB * m) << 24)) >>> 0;
            } else estrella(r, c);
            continue;
          }
          const x = dx * t, y = dy * t, z = -DIST + dz * t, h = 0.004;
          const k1 = mapa(x + h, y - h, z - h), k2 = mapa(x - h, y - h, z + h), k3 = mapa(x - h, y + h, z - h), k4 = mapa(x + h, y + h, z + h);
          let nx = k1 - k2 - k3 + k4, ny = -k1 - k2 + k3 + k4, nz = -k1 + k2 - k3 + k4;
          const nn = Math.hypot(nx, ny, nz) || 1;
          nx /= nn; ny /= nn; nz /= nn;
          const dif = Math.max(0, nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2]);
          let hx = LUZ[0] - dx, hy = LUZ[1] - dy, hz = LUZ[2] - dz;
          const hn = Math.hypot(hx, hy, hz);
          hx /= hn; hy /= hn; hz /= hn;
          const spec = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), 20);
          const fres = Math.pow(1 + Math.min(0, nx * dx + ny * dy + nz * dz), 3);
          let luz = Math.min(1, 0.12 + dif * 0.72 + spec * 0.5 + fres * 0.22);
          // cada forma retoca su luz (bandas, anillos, haces) y su color; durante el morph se mezclan
          const lA = a.luz ? a.luz(x, y, z, luz) : luz, lD = e < 1 && de.luz ? de.luz(x, y, z, luz) : luz;
          luz = lD * (1 - e) + lA * e;
          const mA = a.tinte(x, y, z), mD = e < 1 ? de.tinte(x, y, z) : 0;
          const rA = c1[0] + (a.color2[0] - c1[0]) * mA, gA = c1[1] + (a.color2[1] - c1[1]) * mA, bA = c1[2] + (a.color2[2] - c1[2]) * mA;
          const rD = c0[0] + (de.color2[0] - c0[0]) * mD, gD = c0[1] + (de.color2[1] - c0[1]) * mD, bD = c0[2] + (de.color2[2] - c0[2]) * mD;
          const k = 0.36 + luz * 0.74, w = spec * 70;
          const cr = Math.min(255, (rD + (rA - rD) * e) * k + w), cg = Math.min(255, (gD + (gA - gD) * e) * k + w), cb = Math.min(255, (bD + (bA - bD) * e) * k + w);
          celdas[r * W + c] = (Math.min(NR - 1, Math.max(1, (luz * (NR - 1)) | 0)) | (cr << 8) | (cg << 16) | (cb << 24)) >>> 0;
        }
      }
      term.pintar();
    };

    // Los caracteres no necesitan 60 fps: se calcula a ~30 y el resto del tiempo queda libre.
    let paridad = 0;
    const frame = (ahora, dt) => {
      T += dt;
      if (f < 1) f = Math.min(1, f + dt * 1.15);
      else if (cola) { de = a; a = cola; cola = null; f = 0; }
      // Entrelazado: cada fotograma calcula la mitad de las filas (cada fila se renueva a 30 Hz,
      // pero el coste se reparte y no hay fotogramas que se pasen de tiempo).
      paridad ^= 1;
      pintar(paridad);
    };

    api.current = (i) => {
      const nueva = lista[i];
      if (!nueva || nueva === (cola || a)) return;
      if (quieto) { de = a = nueva; f = 1; pintar(); return; }
      if (f >= 1) { de = a; a = nueva; f = 0; }
      else cola = nueva;
    };

    medir();
    if (quieto) pintar(); else pintar(0); // la otra mitad, en el siguiente fotograma
    fuenteLista(fontSize).then(() => { if (medir()) pintar(quieto ? -1 : paridad); });
    // el primer aviso del observador llega nada más observar y es redundante
    let primero = true;
    const ro = new ResizeObserver(() => { if (primero) { primero = false; return; } if (medir()) pintar(quieto ? -1 : paridad); });
    ro.observe(cv);
    const parar = quieto ? () => {} : bucleVisible(cv, frame);
    return () => { parar(); ro.disconnect(); api.current = null; term.destruir(); };
  };

  useEffect(() => { api.current?.(activa); }, [activa]);

  return <canvas ref={ref} className={`ascii-canvas ${className}`} aria-hidden="true" />;
};

export default AsciiSolid;
