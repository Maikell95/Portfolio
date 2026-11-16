import { useEffect, useRef } from "react";
import { RAMPA, bucleVisible, colorCss, degradado, fuenteLista, movimientoReducido } from "./nucleo";
import { crearTerminal, glifo } from "./terminal";
import { gravedad } from "./gravedad";

// =====================================================================
//  Agujero negro de Schwarzschild dibujado con caracteres. Fondo fijo de toda la web.
//
//  Cada celda traza un rayo de luz que se curva por la gravedad (geodésica nula, rs = 1).
//  La cámara no se mueve, así que las geodésicas se trazan UNA sola vez y se guarda por celda
//  dónde cae cada rayo; cada fotograma solo anima la textura del disco (rotación kepleriana)
//  y decide qué carácter va en cada celda. Dibuja la GPU (ver terminal.js).
//
//  Además es el "sumidero" de gravedad.js: los bloques de la página salen de aquí convertidos
//  en caracteres y vuelven aquí, estirados, cuando dejan la pantalla.
//
//  Props:
//    centro / centroMovil   [x, y] del agujero: fracción del lienzo (0..1) o píxeles (>1).
//                           Las variantes Movil se usan cuando el lienzo mide 980 px de ancho o menos.
//    span / spanMovil       ancho del disco como fracción del ancho del lienzo
//    maxEscala(Movil)       tope de píxeles por radio de Schwarzschild
//    elev, roll             cámara: altura sobre el plano del disco y alabeo (radianes)
//    velo(fx, fy, movil)    cuánto se deja ver el fondo en cada punto (0..1): se apaga donde va el texto
//    atenuarScroll          el fondo baja de intensidad al dejar atrás la portada
//    frases                 textos que aparecen junto al agujero y caen en espiral, letra a letra
//    anclas / anclasMovil   dónde pueden aparecer, en radios desde el centro [[dx, dy], ...]
//    onStats                recibe { cols, rows, fps, absorbidas, encendidas, particulas } dos veces por segundo
//    paleta                 "marca" (oro → oro claro → blanco) o "fuego" (cuerpo negro)
// =====================================================================

const R_IN = 3, R_OUT = 14; // ISCO y borde exterior del disco
const D = 30; // distancia de la cámara
const NC = RAMPA.length;
const NF = 48; // tonos del disco
const Q = 0.6; // achatado de la órbita de las letras en pantalla
const MAX_PARTICULAS = 7000, MAX_BLOQUE = 1400;

const PALETAS = {
  // dorado de base; lo más brillante (borde interior, lado Doppler) se va a dorado claro y blanco
  marca: [[0, 34, 22, 8], [0.2, 96, 66, 22], [0.42, 168, 126, 46], [0.6, 212, 169, 74], [0.76, 236, 200, 122], [0.9, 255, 238, 196], [1, 255, 253, 246]],
  fuego: [[0, 30, 4, 4], [0.22, 140, 25, 8], [0.45, 235, 95, 25], [0.7, 255, 185, 80], [0.88, 255, 235, 180], [1, 255, 255, 250]],
};
// Estrellas blancas (detalle del fondo) y nebulosa morada muy tenue.
const ESTRELLAS = [[236, 238, 255], [255, 250, 240], [214, 206, 255], [58, 46, 104], [40, 32, 78]];
const IDX_ESTRELLA = NF, IDX_NEBULA = NF + 3;

const c32 = (r, g, b) => ((r << 8) | (g << 16) | (b << 24)) >>> 0;
// Calor de una partícula según lo cerca que está del horizonte: se apaga → oro → casi blanco.
const NL = 24;
const CALOR = degradado([[0, 70, 44, 12], [0.18, 255, 240, 200], [0.45, 232, 186, 96], [1, 190, 150, 80]], NL);
const CALOR32 = CALOR.map((c) => c32(...c));

// Ruido de valor + fbm para la nebulosa de fondo (se calcula una vez por celda al medir).
const hash2 = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const ruido = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x, y) => {
  let s = 0, a = 0.5;
  for (let o = 0; o < 5; o++) { s += a * ruido(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; }
  return s / 0.97;
};
// Tonos de la nebulosa: morado, rosa (puente entre morado y oro) y polvo dorado.
const NEB_TONOS = [[139, 92, 246], [176, 110, 214], [208, 124, 176], [212, 169, 74]];
const TINTE_ESTRELLA = [[236, 238, 255], [255, 246, 228], [214, 206, 255]];

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Lo que no depende del tiempo se calcula al trazar y se guarda por celda:
// la velocidad angular kepleriana (ω ∝ r^-1.5) y el brillo base con el Doppler ya aplicado.
const kepler = (r) => 2.2 / Math.pow(r, 1.5);
const brillo = (r, g) => Math.pow(R_IN / r, 1.4) * smooth(R_IN * 0.92, R_IN + 0.7, r) * (1 - smooth(R_OUT - 5, R_OUT, r)) * g * 2.6;

// Emisión del disco en (r, phi) en el instante T: solo la textura que gira.
const disco = (r, phi, k, b, T) => {
  const ang = phi - k * T;
  return b * (0.6 + 0.4 * (0.5 * Math.sin(3 * ang + r * 1.9) + 0.3 * Math.sin(8 * ang - r * 3.3 + T * 0.7) + 0.2 * Math.sin(17 * ang + r * 6.1)));
};

// Luminancia -> (carácter, tono), tabulado: v = L^0.6
const NLUT = 512;
const LUT_C = new Uint8Array(NLUT), LUT_K = new Uint8Array(NLUT);
for (let i = 0; i < NLUT; i++) {
  const v = Math.min(1, Math.pow((i + 0.5) / NLUT, 0.6));
  LUT_C[i] = Math.min(NC - 1, (1 + v * (NC - 1)) | 0);
  LUT_K[i] = Math.min(NF - 1, (v * NF) | 0);
}

const veloPorDefecto = (fx, fy, movil, y) => (movil ? 1 - 0.9 * smooth(230, 390, y) : 0.05 + 0.95 * smooth(0.36, 0.66, fx));
const G_PUNTO = glifo("·"), G_BLOQUE = glifo("█");
const G_CAJA = [glifo("-"), glifo("|"), glifo("+")];
const G_CHISPA = [glifo("*"), glifo(".")];

const AsciiBlackHole = ({
  className = "",
  centro = [0.5, 0.5],
  centroMovil,
  span = 0.8,
  spanMovil,
  maxEscala = 46,
  maxEscalaMovil,
  elev = 0.33,
  roll = 0.1,
  velo = veloPorDefecto,
  atenuarScroll = true,
  fontSize = 12,
  frases = null,
  anclas = [[-9, -5.5], [2, -6.5], [-10, 4.5], [3, 5.5]],
  anclasMovil,
  onStats,
  paleta = "marca",
}) => {
  const ref = useRef(null);
  const opciones = useRef({});
  opciones.current = { centro, centroMovil, span, spanMovil, maxEscala, maxEscalaMovil, velo, atenuarScroll, fontSize, frases, anclas, anclasMovil, onStats };

  useEffect(() => {
    const cv = ref.current;
    const quieto = movimientoReducido();
    const fondo = colorCss("--bg");
    const term = crearTerminal(cv, { fondo });
    if (!term) return; // sin WebGL: fondo liso y la página funciona igual
    const PALETA = degradado(PALETAS[paleta] || PALETAS.marca, NF).concat(ESTRELLAS);
    const PAL32 = PALETA.map((c) => c32(...c));
    const o = () => opciones.current;

    let wPx = 0, hPx = 0, font = 12, cw = 7, ch = 14, W = 0, H = 0, anchoM = 0;
    let s = 30, cx = 0, cy = 0, movil = false, celdas = null;
    let R1, P1, K1, G1, R2, P2, K2, G2, F, V; // por celda; F: -1 capturado, 0 vacío, >0 estrella, <-1 nebulosa; V: velo
    let NB1, NB2, NH, PS;
    let base = null; // cielo + disco: se recalcula a 30 Hz; las partículas se pintan encima cada fotograma // nebulosa de fondo: dos capas que se funden despacio, su tono y el polvo
    let vivo = true;

    // ---------- Cámara fija: órbita a distancia D, mirando al centro ----------
    const ce = Math.cos(elev), se = Math.sin(elev), cr = Math.cos(roll), sr = Math.sin(roll);
    const camY = se * D, camZ = -ce * D, fwY = -se, fwZ = ce, upY = ce, upZ = se;

    // ---------- Trazado de un rayo (geodésica en Schwarzschild) ----------
    const trazar = (i, px, py) => {
      const X0 = (px - cx) / (s * D), Y0 = -(py - cy) / (s * D);
      const X = X0 * cr - Y0 * sr, Y = X0 * sr + Y0 * cr;
      let vx = -X, vy = fwY + upY * Y, vz = fwZ + upZ * Y;
      const n = Math.hypot(vx, vy, vz);
      vx /= n; vy /= n; vz /= n;
      let x = 0, y = camY, z = camZ;
      // momento angular al cuadrado (se conserva)
      const lx = y * vz - z * vy, ly = z * vx - x * vz, lz = x * vy - y * vx;
      const h2 = lx * lx + ly * ly + lz * lz;
      let hits = 0;
      R1[i] = 0; R2[i] = 0; F[i] = 0;
      for (let k = 0; k < 700; k++) {
        const r2 = x * x + y * y + z * z, r = Math.sqrt(r2);
        if (r < 1.0) { F[i] = -1; return; } // cae al horizonte
        if (r > D + 15 && x * vx + y * vy + z * vz > 0) break; // escapa
        const dt = Math.min(1.2, Math.max(0.03, 0.06 * (r - 0.8)));
        const a = (-1.5 * h2) / (r2 * r2 * r); // a = -1.5 h² x / r⁵
        vx += a * x * dt; vy += a * y * dt; vz += a * z * dt;
        const y0 = y;
        x += vx * dt; y += vy * dt; z += vz * dt;
        if (y0 * y < 0) {
          // cruza el plano del disco
          const f = y0 / (y0 - y);
          const hx = x - vx * dt * (1 - f), hz = z - vz * dt * (1 - f);
          const rr = Math.hypot(hx, hz);
          if (rr > R_IN * 0.92 && rr < R_OUT) {
            const phi = Math.atan2(hz, hx);
            // Doppler relativista + corrimiento gravitacional
            const beta = Math.min(0.6, Math.sqrt(0.5 / (rr - 1)));
            const gam = 1 / Math.sqrt(1 - beta * beta);
            const vn = Math.hypot(vx, vy, vz);
            const vdotT = (-Math.sin(phi) * vx + Math.cos(phi) * vz) / vn;
            const g = Math.sqrt(1 - 1 / rr) / (gam * (1 + beta * vdotT));
            const gp = Math.pow(g, 1.6);
            if (hits === 0) { R1[i] = rr; P1[i] = phi; K1[i] = kepler(rr); G1[i] = brillo(rr, gp); }
            else { R2[i] = rr; P2[i] = phi; K2[i] = kepler(rr); G2[i] = brillo(rr, gp); }
            if (++hits === 2) return;
          }
        }
      }
      // dirección final -> cielo de estrellas (lenteado)
      const vn = Math.hypot(vx, vy, vz);
      const th = Math.acos(vy / vn), ph = Math.atan2(vz, vx);
      const qi = Math.floor(ph * 120), qj = Math.floor(th * 120);
      let hsh = Math.sin(qi * 127.1 + qj * 311.7) * 43758.5453;
      hsh -= Math.floor(hsh);
      if (hsh > 0.986) F[i] = 0.2 + (hsh - 0.986) / 0.014;
      else {
        const neb = Math.sin(ph * 2 + th * 3) * Math.sin(th * 5 - ph) + Math.sin(ph * 5 + 1) * 0.3;
        if (neb > 0.9) F[i] = -1 - (neb - 0.9) * 2;
      }
    };

    // El trazado se reparte en varios fotogramas (por filas) para no bloquear la carga.
    let fila = 0, trazando = false;
    // Nebulosa: fbm con el dominio deformado (filamentos, no manchas redondas) más una banda
    // galáctica inclinada que cruza la pantalla pasando por el agujero. Se calcula fila a fila
    // junto con el trazado de rayos (repartido entre fotogramas: sin tirón al cargar).
    const nebulosaFila = (r) => {
      const tb = Math.tan(-0.32), escN = movil ? 210 : 300;
      for (let k = 0, i = r * W; k < W; k++, i++) {
        const px = (k + 0.5) * cw, py = (r + 0.5) * ch, x = px / escN, y = py / escN;
        const w = fbm(x * 0.7 + 3.1, y * 0.7 + 1.7);
        const db = Math.abs(py - cy - tb * (px - cx)) / hPx;
        const banda = Math.exp(-((db / 0.24) ** 2)) * 0.32;
        NB1[i] = fbm(x + 1.9 * w, y + 1.1 * w) * 0.78 + banda;
        NB2[i] = fbm(x * 1.15 + 1.9 * w + 40, y * 1.15 - 20 + 0.8 * w) * 0.78 + banda;
        NH[i] = fbm(x * 0.45 + 80, y * 0.45 - 30);
        PS[i] = hash2(k * 1.31 + 0.5, r * 2.17 + 0.5);
      }
    };

    const trazarFilas = (ms) => {
      const t0 = performance.now();
      while (fila < H) {
        const py = (fila + 0.5) * ch;
        for (let c = 0; c < W; c++) trazar(fila * W + c, (c + 0.5) * cw, py);
        nebulosaFila(fila);
        fila++;
        if (performance.now() - t0 > ms) return;
      }
      trazando = false;
    };

    const poner = (col, row, valor) => {
      if (col >= 0 && col < W && row >= 0 && row < H) celdas[row * W + col] = valor;
    };

    // ---------- Frases que caen al agujero ----------
    const fr = { fase: "espera", t: 0, pausa: 2.4, idx: 0, ancla: 0, n: 0, letras: [] };
    let absorbidas = 0;
    const pasoFrases = (dt) => {
      const op = o();
      const lista = op.frases;
      if (!lista || !lista.length) return;
      fr.t += dt;
      if (fr.fase === "espera") {
        if (fr.t < fr.pausa) return;
        fr.t = 0;
        if (window.scrollY > hPx * 0.35) return; // solo mientras se ve la portada
        const texto = lista[fr.idx % lista.length];
        const puntos = (movil && op.anclasMovil) || op.anclas;
        let sitio = null;
        for (let k = 0; k < puntos.length && !sitio; k++) {
          const [ax, ay] = puntos[(fr.ancla + k) % puntos.length];
          let col = Math.round((cx + ax * s) / cw);
          const row = Math.round((cy + ay * s) / ch);
          col = Math.min(col, W - texto.length - 2);
          if (col >= 1 && row >= 1 && row < H - 1) {
            sitio = { col, row };
            fr.ancla = (fr.ancla + k + 1) % puntos.length;
          }
        }
        if (!sitio) return;
        fr.idx++;
        fr.letras = [...texto].map((chr, k) => ({ g: glifo(chr), col: sitio.col + k, row: sitio.row, viva: chr !== " ", suelta: false, sale: 0, r: 0, th: 0, rastro: [] }));
        fr.fase = "escribe";
        fr.n = 0;
      } else if (fr.fase === "escribe") {
        const L = fr.letras.length;
        fr.n = Math.min(L, Math.floor(fr.t / 0.075));
        if (fr.t > L * 0.075 + 2.2) {
          // se suelta primero el extremo más cercano al agujero: parece que tiran del hilo
          const cerca = Math.abs(fr.letras[0].col * cw - cx) < Math.abs(fr.letras[L - 1].col * cw - cx);
          fr.letras.forEach((l, k) => { l.sale = (cerca ? k : L - 1 - k) * 0.14; });
          fr.fase = "cae";
          fr.t = 0;
        }
      } else {
        let vivas = 0;
        for (const l of fr.letras) {
          if (!l.viva) continue;
          vivas++;
          if (!l.suelta) {
            if (fr.t < l.sale) continue;
            l.suelta = true;
            const u = ((l.col + 0.5) * cw - cx) / s, v = ((l.row + 0.5) * ch - cy) / (s * Q);
            l.r = Math.max(2.6, Math.hypot(u, v));
            l.th = Math.atan2(v, u);
          }
          const arranque = Math.min(1, 0.12 + (fr.t - l.sale) / 1.4);
          l.th += 0.6 * Math.pow(8 / l.r, 1.5) * dt * arranque;
          l.r -= (0.55 + 5 / l.r) * dt * arranque;
          if (l.r < 2.3) { l.viva = false; continue; }
          const col = Math.floor((cx + l.r * Math.cos(l.th) * s) / cw);
          const row = Math.floor((cy + l.r * Math.sin(l.th) * s * Q) / ch);
          if (col !== l.col || row !== l.row) {
            l.rastro.unshift([l.col, l.row]);
            if (l.rastro.length > 3) l.rastro.pop();
            l.col = col; l.row = row;
          }
        }
        if (!vivas) {
          absorbidas++;
          fr.fase = "espera";
          fr.t = 0;
          fr.pausa = 1.6;
          fr.letras = [];
        }
      }
    };
    const LETRA_QUIETA = c32(214, 206, 228), CURSOR = c32(212, 169, 74);
    const pintarLetras = () => {
      const escribiendo = fr.fase === "escribe";
      for (let k = 0; k < fr.letras.length; k++) {
        const l = fr.letras[k];
        if (!l.viva || (escribiendo && k >= fr.n)) continue;
        if (!l.suelta) { poner(l.col, l.row, l.g | LETRA_QUIETA); continue; }
        const ti = Math.min(NL - 1, Math.max(0, (((l.r - 2.3) / 9.7) * NL) | 0));
        const c = CALOR[ti];
        for (let j = 0; j < l.rastro.length; j++) {
          const a = 0.5 - j * 0.14;
          poner(l.rastro[j][0], l.rastro[j][1], G_PUNTO | c32(fondo[0] + (c[0] - fondo[0]) * a, fondo[1] + (c[1] - fondo[1]) * a, fondo[2] + (c[2] - fondo[2]) * a));
        }
        poner(l.col, l.row, l.g | CALOR32[ti]);
      }
      if (escribiendo && fr.n < fr.letras.length) poner(fr.letras[fr.n].col, fr.letras[fr.n].row, G_BLOQUE | CURSOR);
    };

    // ---------- Bloques de la página que salen del agujero o caen a él ----------
    const grupos = [];
    let nParticulas = 0;
    const rango = document.createRange();
    // ¿Este elemento se ve como una caja? (fondo o borde visibles: tarjetas, botones, paneles)
    const esCaja = (st) => {
      const bg = st.backgroundColor, img = st.backgroundImage;
      const fondoVisible = (bg && bg !== "transparent" && !/,\s*0\)$/.test(bg)) || (img && img !== "none");
      const borde = parseFloat(st.borderTopWidth) > 0 && st.borderTopStyle !== "none" && !/,\s*0\)$/.test(st.borderTopColor);
      return fondoVisible || borde;
    };
    // Convierte un elemento del DOM en una nube de caracteres colocados sobre su propio texto.
    // Orden: primero los marcos ASCII de sus cajas, luego las letras en orden de lectura, luego las imágenes.
    // Además guarda las "líneas" (rectángulos de texto o imagen) para descubrir el texto real línea a línea.
    const muestrear = (el, tope = MAX_BLOQUE) => {
      const caja = el.getBoundingClientRect();
      if (!caja.width || caja.bottom < -300 || caja.top > hPx + 300) return null;
      const pts = [], alto = [], ancho = [], lid = [], lins = [];
      const punto = (x, y, gi, mh, mw, l) => { pts.push(x, y, gi); alto.push(mh); ancho.push(mw); lid.push(l); };
      // marcos de las cajas (el propio bloque y sus descendientes con fondo o borde)
      const cajas = [];
      const cands = [el, ...el.querySelectorAll("*")];
      for (let c = 0; c < cands.length && c < 400 && cajas.length < 16; c++) {
        if (!esCaja(getComputedStyle(cands[c]))) continue;
        const r = cands[c].getBoundingClientRect();
        if (r.width < 30 || r.height < 18 || r.width * r.height < 900) continue;
        cajas.push(r);
      }
      for (const r of cajas) {
        const x0 = r.left - caja.left + cw / 2, x1 = r.right - caja.left - cw / 2, y0 = r.top - caja.top + ch / 2, y1 = r.bottom - caja.top - ch / 2;
        for (let x = x0; x <= x1 + 0.1; x += cw) {
          const esq = x === x0 || x + cw > x1 + 0.1;
          punto(x, y0, esq ? G_CAJA[2] : G_CAJA[0], ch / 2, cw / 2, -1);
          punto(x, y1, esq ? G_CAJA[2] : G_CAJA[0], ch / 2, cw / 2, -1);
        }
        for (let y = y0 + ch; y < y1 - ch / 2; y += ch) { punto(x0, y, G_CAJA[1], ch / 2, cw / 2, -1); punto(x1, y, G_CAJA[1], ch / 2, cw / 2, -1); }
      }
      const nMarco = pts.length / 3;
      const paseo = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let nodo = paseo.nextNode(); nodo && pts.length < 27000; nodo = paseo.nextNode()) {
        // data-texto: el texto definitivo de lo que se está descifrando (AsciiDecode)
        const txt = (nodo.parentElement?.dataset.texto ?? nodo.nodeValue).replace(/\s+/g, " ");
        if (!txt.trim()) continue;
        rango.selectNodeContents(nodo);
        // Cada letra una sola vez y en su sitio: las letras del nodo se reparten por sus líneas
        // en proporción al ancho de cada una, en el orden de lectura.
        const lineas = [];
        let total = 0;
        for (const rc of rango.getClientRects()) if (rc.width >= 2 && rc.height >= 2) { lineas.push(rc); total += rc.width; }
        if (!total) continue;
        let k = 0;
        for (const rc of lineas) {
          const l = lins.length;
          lins.push({ x: rc.left - caja.left, y: rc.top - caja.top, w: rc.width, h: rc.height });
          const cuantos = Math.max(1, Math.round((txt.length * rc.width) / total));
          const paso = rc.width / cuantos, y = rc.top + rc.height / 2 - caja.top;
          for (let j = 0; j < cuantos && k < txt.length; j++, k++) {
            // solo lo que se puede dibujar: la regla ─── de las cabeceras no ocupa turno ni retrasa el titular
            const gi = txt[k] === " " ? 0 : glifo(txt[k]);
            if (gi) punto(rc.left + (j + 0.5) * paso - caja.left, y, gi, rc.height / 2, paso / 2, l);
          }
        }
      }
      // imágenes: una mancha de la rampa de caracteres; cada imagen es una "línea"
      el.querySelectorAll("img").forEach((im) => {
        const rc = im.getBoundingClientRect();
        const l = lins.length;
        lins.push({ x: rc.left - caja.left, y: rc.top - caja.top, w: rc.width, h: rc.height });
        for (let y = rc.top + ch / 2; y < rc.bottom; y += ch) {
          for (let x = rc.left + cw / 2; x < rc.right; x += cw) {
            const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, a = h - Math.floor(h);
            if (a < 0.3) punto(x - caja.left, y - caja.top, 1 + ((a * 50) | 0), ch / 2, cw / 2, l);
          }
        }
      });
      let n = pts.length / 3;
      if (!n) return null;
      const paso = Math.max(1, Math.ceil(n / tope));
      n = Math.ceil(n / paso);
      const g = { el, n, dx: new Float32Array(n), dy: new Float32Array(n), gl: new Uint8Array(n), del: new Float32Array(n), lh: new Float32Array(n), aw: new Float32Array(n), lid: new Int32Array(n), dur: new Float32Array(n), t: 0, fin: 0, p: 0, mascara: "", cajas: cajas.length > 0, lins };
      let nm = 0;
      for (let i = 0; i < n; i++) {
        const o = i * paso;
        g.dx[i] = pts[o * 3]; g.dy[i] = pts[o * 3 + 1]; g.gl[i] = pts[o * 3 + 2];
        g.lh[i] = alto[o]; g.aw[i] = ancho[o]; g.lid[i] = lid[o];
        if (o < nMarco) nm++;
      }
      g.nMarco = nm;
      // última letra (muestreada) de cada línea: la línea entera se descubre cuando esa letra se posa.
      // Si a una línea no le tocó ninguna letra, se descubre junto con la anterior.
      const ultima = new Int32Array(lins.length).fill(-1);
      for (let i = nm; i < n; i++) if (g.lid[i] >= 0) ultima[g.lid[i]] = i;
      for (let l = 0, prev = nm - 1; l < lins.length; l++) { if (ultima[l] < 0) ultima[l] = prev; prev = ultima[l]; }
      g.ultima = ultima;
      const m = /(\d+)[, ]+(\d+)[, ]+(\d+)/.exec(getComputedStyle(el).color);
      g.color = m ? [+m[1], +m[2], +m[3]] : [236, 232, 242];
      g.x0 = caja.left;
      return g;
    };
    // Ritmo lento, a juego con el disco: cada letra tarda DUR_* en hacer su viaje y salen
    // una detrás de otra en orden de lectura (al entrar) o desde la última (al salir).
    // Al entrar llegan primero los marcos ASCII de las cajas; luego las letras, y el texto real
    // se descubre (máscara CSS por líneas) justo detrás de la última letra posada: el que lee no
    // espera a que llegue todo el bloque. Las cajas (fondo y borde reales) se solidifican al final.
    // Duración de cada viaje según la distancia que recorre (no todas tardan lo mismo: así la
    // velocidad es parecida para todas y no "corren" las que vienen de más lejos), con un ±10 %
    // de variación por letra para que no parezca mecánico. El marco de las cajas, más rápido.
    const durEntra = (x, marco) => (marco ? 0.9 + 0.6 * x : 1.3 + 1.3 * x) * (0.9 + Math.random() * 0.2);
    const durSale = (x) => (1.1 + 1.2 * x) * (0.9 + Math.random() * 0.2);
    // ASENTAR: fracción del viaje a la que la letra ya se ve en su sitio (k > 0.93 con la curva
    // de frenado suave k = 1 - (1-e)²): en ese mismo instante se vuelve texto real, sin esperar.
    const ASENTAR = 0.74;
    const MARCO = [212, 169, 74];
    const quitarMascara = (el, solidificar = false) => {
      el.classList.remove("g-mascara", "g-cajas");
      for (const pr of ["mask-image", "-webkit-mask-image", "mask-size", "-webkit-mask-size", "mask-position", "-webkit-mask-position"]) el.style.removeProperty(pr);
      if (solidificar) {
        el.classList.add("g-solidifica");
        setTimeout(() => el.classList.remove("g-solidifica"), 800);
      }
    };
    // Al terminar de salir: quitar la máscara sin que el texto real asome un instante
    // (con g-fuera ya está a opacidad 0; se corta la transición para que no haga fundido).
    const terminarSalida = (el) => {
      // transition:none y el cambio de clase se aplican en el mismo cálculo de estilo: no hay
      // fundido, y no hace falta forzar un reflujo para "comprometerlo"
      el.style.transition = "none";
      quitarMascara(el);
      requestAnimationFrame(() => requestAnimationFrame(() => el.style.removeProperty("transition")));
    };
    const ponerMascara = (el, capas, tamanos, posiciones) => {
      const img = capas.length ? capas.join(",") : "linear-gradient(transparent, transparent)";
      el.style.setProperty("mask-image", img); el.style.setProperty("-webkit-mask-image", img);
      el.style.setProperty("mask-size", tamanos.join(",") || "0 0"); el.style.setProperty("-webkit-mask-size", tamanos.join(",") || "0 0");
      el.style.setProperty("mask-position", posiciones.join(",") || "0 0"); el.style.setProperty("-webkit-mask-position", posiciones.join(",") || "0 0");
    };
    // Máscara = las líneas ya completas + la línea en curso hasta la letra que falta.
    // Cada línea se recorta por abajo donde empieza la siguiente si esa aún no se ha descubierto
    // (en titulares apretados las astas de una línea invaden la caja de la de arriba).
    const actualizarMascara = (g) => {
      const L = g.lins, p = g.p, cur = p < g.n ? g.lid[p] : -1;
      let llenas = 0;
      while (llenas < L.length && g.ultima[llenas] < p) llenas++;
      const gxl = cur >= 0 ? Math.max(0, g.dx[p] - g.aw[p] - L[cur].x) : 0;
      const firma = `${llenas}|${cur}|${gxl | 0}`;
      if (firma === g.mascara) return;
      g.mascara = firma;
      const capas = [], tam = [], pos = [];
      const alto = (l) => {
        const sig = L[l + 1];
        return sig && l + 1 >= llenas && sig.y > L[l].y && sig.y < L[l].y + L[l].h ? sig.y - L[l].y : L[l].h;
      };
      for (let l = 0; l < llenas; l++) { capas.push("linear-gradient(#000,#000)"); tam.push(`${Math.ceil(L[l].w) + 2}px ${Math.ceil(alto(l))}px`); pos.push(`${Math.floor(L[l].x) - 1}px ${Math.floor(L[l].y)}px`); }
      if (cur >= 0 && cur >= llenas) {
        capas.push(`linear-gradient(to right,#000 ${Math.max(0, gxl - 22) | 0}px,transparent ${gxl | 0}px)`);
        tam.push(`${Math.ceil(L[cur].w) + 2}px ${Math.ceil(alto(cur))}px`); pos.push(`${Math.floor(L[cur].x) - 1}px ${Math.floor(L[cur].y)}px`);
      }
      ponerMascara(g.el, capas, tam, pos);
    };
    const lanzar = (el, modo, opciones = {}) => {
      if (document.hidden || !celdas) return null;
      for (let i = grupos.length - 1; i >= 0; i--) if (grupos[i].el === el) { nParticulas -= grupos[i].n; grupos.splice(i, 1); }
      quitarMascara(el);
      // Con mucha carga (p. ej. todos los bloques de la portada a la vez) no se salta el efecto:
      // el bloque se forma igual, con menos letras.
      const g = muestrear(el, Math.max(60, Math.min(MAX_BLOQUE, MAX_PARTICULAS - nParticulas)));
      if (!g) return null;
      g.modo = modo;
      const n = g.n, nm = g.nMarco, nt = n - nm;
      if (modo === "entra") {
        // el marco llega primero y deprisa; las letras después, una a una
        // rapida: relevo en el mismo sitio (proyectos fijados): sin hueco vacío entre uno y otro
        const rap = opciones.rapida ? 0.6 : 1;
        g.reparto = opciones.rapida ? Math.min(1.5, 0.3 + nt * 0.003) : Math.min(3.4, 0.6 + nt * 0.006);
        const tMarco = nm ? 0.4 * rap : 0;
        for (let i = 0; i < nm; i++) g.del[i] = (i / nm) * tMarco * 0.8 + Math.random() * 0.05;
        for (let i = nm; i < n; i++) g.del[i] = tMarco + ((i - nm) / Math.max(1, nt)) * g.reparto + Math.random() * 0.05;
        let ultimo = 0;
        for (let i = 0; i < n; i++) {
          g.dur[i] = durEntra(Math.max(0, (wPx + 24 - g.x0 - g.dx[i]) / wPx), i < nm) * rap;
          ultimo = Math.max(ultimo, g.del[i] + g.dur[i] * ASENTAR);
        }
        g.fin = ultimo + 0.6; // red de seguridad
        ponerMascara(el, [], [], []);
        el.classList.add("g-mascara");
        if (g.cajas) el.classList.add("g-cajas");
      } else {
        // Salida simétrica: el texto real se va borrando desde el final justo cuando cada letra
        // se despega y se va volando; el marco de las cajas es lo último en irse.
        // rapida: relevo en el mismo sitio (proyectos fijados): se deshace en menos de un segundo
        g.reparto = opciones.rapida ? Math.min(0.55, 0.2 + n * 0.0012) : Math.min(2.4, 0.4 + n * 0.004);
        let ultimo = 0;
        for (let i = 0; i < n; i++) {
          g.del[i] = ((n - 1 - i) / n) * g.reparto + Math.random() * 0.04;
          g.dur[i] = opciones.agujero ? 1.7 + Math.random() * 0.5 : durSale(Math.max(0, (g.x0 + g.dx[i] + 24) / wPx)) * (opciones.rapida ? 0.6 : 1);
          ultimo = Math.max(ultimo, g.del[i] + g.dur[i]);
        }
        g.fin = ultimo + 0.1;
        g.p = n; // letras que siguen en su sitio (prefijo)
        g.agujero = !!opciones.agujero; // 404: cae en espiral dentro del agujero en vez de irse por la izquierda
        el.classList.add("g-mascara");
        if (g.cajas) el.classList.add("g-cajas");
        actualizarMascara(g);
      }
      nParticulas += n;
      grupos.push(g);
      return modo === "entra" ? 0 : true; // entra: el texto real se muestra ya, enmascarado; sale: lo gestiona el lienzo
    };
    const pintarGrupos = (dt, cuadro) => {
      // Primero TODAS las lecturas de posición y después las escrituras (máscaras): intercalarlas
      // obligaba al navegador a recalcular el diseño de la página una vez por bloque y fotograma.
      const cajas = grupos.map((g) => (g.el.isConnected ? g.el.getBoundingClientRect() : null));
      for (let gi = grupos.length - 1; gi >= 0; gi--) {
        const g = grupos[gi];
        g.t += dt;
        const entra = g.modo === "entra", col = g.color;
        let terminado = false;
        if (entra) {
          // avanza el frente de letras ya asentadas (prefijo en orden de lectura) y mueve la máscara
          while (g.p < g.n && g.t - g.del[g.p] >= g.dur[g.p] * ASENTAR) g.p++;
          if (g.p >= g.n) terminado = true;
          else if (g.p >= g.nMarco) actualizarMascara(g);
        } else {
          // retrocede el prefijo de letras que siguen en su sitio y encoge la máscara
          const antes = g.p;
          while (g.p > 0 && g.t >= g.del[g.p - 1]) g.p--;
          if (g.p !== antes) {
            if (g.p > g.nMarco) actualizarMascara(g);
            else if (antes > g.nMarco) ponerMascara(g.el, [], [], []);
          }
        }
        if (terminado || g.t > g.fin || !g.el.isConnected) { if (entra) quitarMascara(g.el, true); else terminarSalida(g.el); nParticulas -= g.n; grupos.splice(gi, 1); continue; }
        const caja = cajas[gi];
        for (let i = 0; i < g.n; i++) {
          const tX = caja.left + g.dx[i], tY = caja.top + g.dy[i];
          let e = (g.t - g.del[i]) / g.dur[i];
          if (e <= 0) {
            if (entra) continue;
            if (i >= g.nMarco) continue; // al salir, mientras no se despega, la letra es el texto real
            e = 0; // el marco ASCII sí se ve en su sitio (la caja real ya está oculta)
          }
          if (entra && i < g.p && i < g.nMarco) {
            // marco ASCII de una caja: se queda en su sitio hasta que la caja real se solidifica
            poner(Math.floor((caja.left + g.dx[i]) / cw), Math.floor((caja.top + g.dy[i]) / ch), g.gl[i] | c32(fondo[0] + (MARCO[0] - fondo[0]) * 0.75, fondo[1] + (MARCO[1] - fondo[1]) * 0.75, fondo[2] + (MARCO[2] - fondo[2]) * 0.75));
            continue;
          }
          if (entra && i < g.p) {
            // ya es texto de verdad: un destello dorado breve detrás de la letra, que recorre el texto
            // siguiendo la lectura (solo una de cada dos, para no recargar)
            const tras = g.t - g.del[i] - g.dur[i] * ASENTAR;
            if (tras < 0.32 && i % 2 === 0) {
              const f = 1 - tras / 0.32;
              poner(Math.floor((caja.left + g.dx[i]) / cw), Math.floor((caja.top + g.dy[i] - g.lh[i]) / ch), (f > 0.6 ? G_CHISPA[0] : G_CHISPA[1]) | c32(fondo[0] + (255 - fondo[0]) * f, fondo[1] + (226 - fondo[1]) * f, fondo[2] + (150 - fondo[2]) * f));
            }
            continue;
          }
          let k, apagar = 1; // k: 0 fuera de la pantalla, 1 en su sitio
          if (entra) {
            if (e >= 1) k = 1;
            else { const q = 1 - e; k = 1 - q * q; } // frenado suave: sin el tirón del principio
          } else {
            if (e >= 1) continue;
            k = 1 - e * e * e;
          }
          // Para no estorbar la lectura, cada letra viaja en horizontal por su propia línea:
          // lo que entra llega desde el borde derecho (el lado del agujero, que lo escupe) y lo
          // que sale se va por el borde izquierdo. Nunca cruzan en diagonal el texto de otras líneas.
          let x, y;
          if (g.agujero) {
            // 404: espiral hacia el horizonte, en el sentido en que gira el disco
            const rH = 2.1 * s, ux = tX - cx, uy = tY - cy;
            const r = rH * 0.7 + (Math.hypot(ux, uy) - rH * 0.7) * k;
            if (r < rH) continue;
            const th = Math.atan2(uy, ux) + (1 - k) * 3.2 * (0.75 + (i % 7) * 0.09);
            x = cx + r * Math.cos(th); y = cy + r * Math.sin(th);
          } else {
            const lejos = entra ? wPx + 24 + (i % 5) * cw * 2 : -24 - (i % 5) * cw * 2;
            x = lejos + (tX - lejos) * k;
            y = tY + Math.sin(i * 1.7 + g.t * 3) * (1 - k) * ch * 0.5; // leve ondulación en vuelo
          }
          if (x < -cw || x > wPx + cw) continue;
          // en vuelo los caracteres son ruido de la rampa; en su sitio, la letra de verdad
          const enSitio = k > 0.93;
          // Menos ruido en pantalla: en vuelo solo viaja una de cada tres letras (las demás
          // aparecen directamente al posarse o desaparecen al soltarse, letra a letra igual).
          if (!enSitio && i % 3 !== 0) continue;
          // al posarse, cada letra "descifra" unos instantes (parpadea entre ruido y su carácter)
          const descifra = entra && e >= 1 && e < 1.18 && ((i * 13 + (cuadro >> 1)) % 3 === 0);
          // en vuelo, caracteres ligeros de la rampa (. , : ; - =), no los densos
          const gl = enSitio && !descifra ? g.gl[i] : 1 + ((i * 7 + (cuadro >> 2)) % 6);
          // color: el del texto en su sitio, dorado caliente mientras vuela
          const cal = CALOR[Math.min(NL - 1, (k * NL) | 0)], m = enSitio ? 1 : k * k, a = enSitio ? apagar : apagar * 0.6;
          const cR = (cal[0] + (col[0] - cal[0]) * m), cG = (cal[1] + (col[1] - cal[1]) * m), cB = (cal[2] + (col[2] - cal[2]) * m);
          const tinta = c32(fondo[0] + (cR - fondo[0]) * a, fondo[1] + (cG - fondo[1]) * a, fondo[2] + (cB - fondo[2]) * a);
          const c0 = Math.floor(x / cw), r0 = Math.floor(y / ch);
          poner(c0, r0, gl | tinta);
          // estela: cuanto más rápido va, más se estira hacia atrás (a la derecha: todo viaja hacia la izquierda)
          const largo = enSitio ? 0 : Math.min(2, ((1 - k) * 3) | 0);
          for (let j = 1; j <= largo; j++) {
            const f = (1 - j / (largo + 1)) * 0.75 * a;
            poner(c0 + j, r0, gl | c32(fondo[0] + (cR - fondo[0]) * f, fondo[1] + (cG - fondo[1]) * f, fondo[2] + (cB - fondo[2]) * f));
          }
        }
      }
    };

    // ---------- Estrellas fugaces: de vez en cuando una cruza el cielo dejando estela ----------
    const meteoros = [];
    let proxMeteoro = 4 + Math.random() * 4;
    const G_METEORO = [glifo("@"), glifo("*"), glifo("+"), glifo("-"), glifo("-"), glifo("."), glifo(".")];
    const pasoMeteoros = (dt) => {
      proxMeteoro -= dt;
      if (proxMeteoro <= 0 && W) {
        proxMeteoro = 7 + Math.random() * 10;
        const izq = Math.random() < 0.5, ang = 0.28 + Math.random() * 0.32, vel = 38 + Math.random() * 22; // columnas por segundo
        meteoros.push({ x: izq ? Math.random() * W * 0.5 : W * (0.5 + Math.random() * 0.5), y: Math.random() * H * 0.45, vx: (izq ? 1 : -1) * Math.cos(ang) * vel, vy: Math.sin(ang) * vel * (cw / ch), t: 0, vida: 1.3 + Math.random() * 0.8 });
      }
      for (let i = meteoros.length - 1; i >= 0; i--) {
        const m = meteoros[i];
        m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt;
        if (m.t > m.vida) { meteoros.splice(i, 1); continue; }
        const vidaA = Math.min(1, m.t / 0.15) * Math.min(1, (m.vida - m.t) / 0.4);
        const sp = Math.hypot(m.vx, m.vy), ux = m.vx / sp, uy = m.vy / sp;
        for (let j = 0; j < 14; j++) {
          const a = vidaA * (1 - j / 14) * 0.95, oro = Math.min(1, j / 6);
          const cr = 250 + (212 - 250) * oro, cg = 248 + (169 - 248) * oro, cb = 240 + (74 - 240) * oro;
          poner(Math.round(m.x - ux * j * 1.15), Math.round(m.y - uy * j * 1.15), G_METEORO[Math.min(G_METEORO.length - 1, j >> 1)] | c32(fondo[0] + (cr - fondo[0]) * a, fondo[1] + (cg - fondo[1]) * a, fondo[2] + (cb - fondo[2]) * a));
        }
      }
    };

    // ---------- Fotograma ----------
    let T = quieto ? 7 : Math.random() * 40, encendidas = 0;
    const pintar = (contar) => {
      // al dejar la portada el fondo baja de intensidad; en móvil más, porque el contenido le pasa justo por encima
      const sc = o().atenuarScroll ? smooth(movil ? 0.08 : 0.2, movil ? 0.5 : 0.95, window.scrollY / Math.max(1, hPx)) : 0;
      const dim = 1 - (movil ? 0.86 : 0.75) * sc; // leyendo: el disco cede protagonismo al texto
      const dimF = 1 - (movil ? 0.45 : 0.3) * sc; // el cielo se atenúa menos que el disco
      let n = 0;
      for (let i = 0, N = W * H; i < N; i++) {
        const v = V[i] * dim;
        let L = 0;
        if (R1[i] > 0) {
          L = disco(R1[i], P1[i], K1[i], G1[i], T);
          if (R2[i] > 0) L += (1 - Math.min(0.95, L * 1.4)) * disco(R2[i], P2[i], K2[i], G2[i], T);
          L *= v;
        }
        if (L > 0.02) {
          const li = L >= 1 ? NLUT - 1 : (L * NLUT) | 0;
          base[i] = LUT_C[li] | PAL32[LUT_K[li]];
          n++;
          continue;
        }
        const f = F[i];
        if (f === -1) { base[i] = 0; continue; } // la sombra: negro absoluto
        // El fondo nunca se apaga del todo: donde va el texto queda a algo menos de la mitad.
        const vb = (0.42 + 0.58 * V[i]) * dimF;
        if (f > 0) {
          // estrella blanca que titila (las de cerca del agujero salen lenteadas)
          const b = f * (0.55 + 0.45 * Math.sin(T * 2.1 + i * 1.7)) * vb;
          const tn = TINTE_ESTRELLA[i % 3], m = 0.22 + 0.78 * Math.min(1, b);
          base[i] = (b > 0.78 ? 8 : b > 0.5 ? 7 : b > 0.3 ? 3 : 1) | c32(fondo[0] + (tn[0] - fondo[0]) * m, fondo[1] + (tn[1] - fondo[1]) * m, fondo[2] + (tn[2] - fondo[2]) * m);
          n++;
          continue;
        }
        // nebulosa: dos capas que se funden muy despacio y respiran un poco
        const mz = 0.5 + 0.5 * Math.sin(T * 0.045 + NH[i] * 2.4);
        const nv = NB1[i] + (NB2[i] - NB1[i]) * mz + 0.035 * Math.sin(T * 0.55 + NB2[i] * 23) + (f < -1 ? 0.08 : 0);
        if (nv > 0.45) {
          const it = Math.min(1, (nv - 0.45) / 0.4);
          const h = NH[i], tn = NEB_TONOS[h < 0.47 ? 0 : h < 0.56 ? 1 : h < 0.63 ? 2 : 3];
          const a = (0.1 + 0.4 * it * Math.sqrt(it)) * vb;
          base[i] = (1 + Math.min(3, (it * 4.5) | 0)) | c32(fondo[0] + (tn[0] - fondo[0]) * a, fondo[1] + (tn[1] - fondo[1]) * a, fondo[2] + (tn[2] - fondo[2]) * a);
        } else if (PS[i] > 0.968) {
          const a = (0.1 + 0.12 * Math.sin(T * 0.8 + i)) * vb; // polvo lejano
          base[i] = 1 | c32(fondo[0] + (220 - fondo[0]) * a, fondo[1] + (214 - fondo[1]) * a, fondo[2] + (240 - fondo[2]) * a);
        } else base[i] = 0;
      }
      if (contar) encendidas = n;
    };

    // ---------- Medidas ----------
    const medir = () => {
      wPx = cv.clientWidth;
      hPx = cv.clientHeight;
      if (!wPx || !hPx) return false;
      const op = o();
      movil = wPx <= 980;
      // Tope de celdas: en pantallas enormes el carácter crece en vez de multiplicarse.
      const tope = movil ? 9000 : 22000;
      font = Math.max(movil ? op.fontSize - 1 : op.fontSize, Math.sqrt((wPx * hPx) / (0.72 * tope)));
      font = Math.round(font * 2) / 2;
      if (!term.medir(font)) return false;
      ({ W, H, cw, ch, celdas } = term);
      anchoM = cw;
      const N = W * H;
      R1 = new Float32Array(N); P1 = new Float32Array(N); K1 = new Float32Array(N); G1 = new Float32Array(N);
      R2 = new Float32Array(N); P2 = new Float32Array(N); K2 = new Float32Array(N); G2 = new Float32Array(N);
      F = new Float32Array(N); V = new Float32Array(N); base = new Uint32Array(N);
      NB1 = new Float32Array(N); NB2 = new Float32Array(N); NH = new Float32Array(N); PS = new Float32Array(N);
      for (let r = 0, i = 0; r < H; r++) for (let c = 0; c < W; c++, i++) V[i] = op.velo(((c + 0.5) * cw) / wPx, ((r + 0.5) * ch) / hPx, movil, (r + 0.5) * ch);
      const c = (movil && op.centroMovil) || op.centro;
      cx = c[0] <= 1 ? c[0] * wPx : c[0];
      cy = c[1] <= 1 ? c[1] * hPx : c[1];
      s = Math.min((((movil && op.spanMovil) || op.span) * wPx) / (2 * R_OUT), (movil && op.maxEscalaMovil) || op.maxEscala);
      fr.fase = "espera"; fr.t = 0; fr.letras = [];
      grupos.length = 0; nParticulas = 0;
      return true;
    };

    const rehacer = () => {
      if (!vivo || !medir()) return;
      fila = 0;
      trazando = true;
      if (quieto) {
        trazarFilas(1e9);
        pintar(true);
        celdas.set(base);
        term.pintar();
        o().onStats?.({ cols: W, rows: H, fps: 0, absorbidas: 0, encendidas, particulas: 0 });
      }
    };

    // Si el equipo no llega a 60 fps, el fondo pasa a pintarse un fotograma sí y otro no
    // durante un rato (los caracteres a 30 Hz se ven igual) y luego vuelve a intentarlo.
    let fpsT = 0, fpsN = 0, media = 1 / 60, mitad = false, hasta = 0, salto = false, dtAcum = 0, cuadro = 0;
    const frame = (ahora, dt) => {
      if (!celdas) return;
      T += dt;
      fpsT += dt; fpsN++;
      media += (dt - media) * 0.04;
      if (!mitad && media > 0.0205) { mitad = true; hasta = ahora + 15000; }
      else if (mitad && ahora > hasta) { mitad = false; media = 1 / 60; }
      dtAcum += dt;
      salto = mitad && !salto;
      const stats = fpsT > 0.5;
      if (!salto) {
        if (trazando) trazarFilas(9);
        // El disco gira despacio: recalcular el cielo y el disco a 30 Hz no se nota y libera
        // la mitad de ese trabajo; las letras que vuelan sí se mueven a 60 Hz.
        if (mitad || trazando || (cuadro & 1) === 0 || stats) pintar(stats);
        celdas.set(base);
        const d = Math.min(0.06, dtAcum);
        dtAcum = 0;
        cuadro++;
        pasoMeteoros(d);
        pasoFrases(d);
        pintarLetras();
        pintarGrupos(d, cuadro);
        term.pintar();
      }
      if (stats) {
        o().onStats?.({ cols: W, rows: H, fps: Math.round(fpsN / fpsT), absorbidas, encendidas, particulas: nParticulas });
        fpsT = fpsN = 0;
      }
    };

    rehacer();
    fuenteLista(font).then(() => {
      if (!vivo) return;
      if (Math.abs(term.anchoM(font) - anchoM) > 0.01) rehacer();
      else { term.medir(font); ({ celdas } = term); if (quieto) { pintar(true); celdas.set(base); term.pintar(); } }
    });

    let pendiente = 0;
    const ro = new ResizeObserver(() => {
      if (cv.clientWidth === wPx && cv.clientHeight === hPx) return;
      cancelAnimationFrame(pendiente);
      pendiente = requestAnimationFrame(rehacer);
    });
    ro.observe(cv);

    let parar = () => {};
    if (!quieto) {
      parar = bucleVisible(cv, frame);
      gravedad.registrar({ entra: (el, op) => lanzar(el, "entra", op), sale: (el, op) => lanzar(el, "sale", op) });
    }

    return () => {
      vivo = false;
      parar();
      gravedad.registrar(null);
      cancelAnimationFrame(pendiente);
      ro.disconnect();
      term.destruir();
    };
  }, [paleta, elev, roll]);

  return <canvas ref={ref} className={`ascii-canvas ${className}`} aria-hidden="true" />;
};

export default AsciiBlackHole;
