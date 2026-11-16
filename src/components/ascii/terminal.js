import { FAMILIA, RAMPA } from "./nucleo";

// =====================================================================
//  "Terminal" en GPU: una rejilla de caracteres dibujada con un solo quad de WebGL.
//  Las escenas no dibujan nada: rellenan un búfer de celdas (4 bytes por celda:
//  glifo, r, g, b) y el sombreador busca cada glifo en un atlas rasterizado una vez.
//  Así el coste por fotograma en CPU es solo decidir qué carácter va en cada celda;
//  fillText, drawImage o putImageData por celda eran lo más caro de las demos originales.
// =====================================================================

// Juego de glifos: la rampa primero (su índice es su luminancia) y luego el resto de lo imprimible.
const EXTRA = "áéíóúüñÁÉÍÓÚÑ¿¡·█";
export const GLIFOS = (() => {
  let s = RAMPA;
  for (let c = 33; c < 127; c++) if (!s.includes(String.fromCharCode(c))) s += String.fromCharCode(c);
  for (const c of EXTRA) if (!s.includes(c)) s += c;
  return s;
})();
const INDICE = new Map([...GLIFOS].map((c, i) => [c, i]));
export const glifo = (c) => INDICE.get(c) ?? 0;

const VS = "attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }";
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uCeldas, uAtlas;
uniform vec2 uRes, uCelda, uRejilla, uTesela, uOrigen;
uniform float uAnchoAtlas;
uniform vec4 uFondo;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uOrigen;
  vec2 celda = floor(p / uCelda);
  float m = 0.0;
  vec3 tinta = vec3(0.0);
  if (p.x >= 0.0 && p.y >= 0.0 && celda.x < uRejilla.x && celda.y < uRejilla.y) {
    vec4 c = texture2D(uCeldas, (celda + 0.5) / uRejilla);
    float g = floor(c.r * 255.0 + 0.5);
    vec2 l = p - floor(celda * uCelda + 0.5);
    if (g > 0.5 && l.x >= 0.0 && l.y >= 0.0 && l.x < uTesela.x && l.y < uTesela.y) {
      m = texture2D(uAtlas, vec2((g * uTesela.x + l.x) / uAnchoAtlas, l.y / uTesela.y)).a;
      tinta = c.gba;
    }
  }
  gl_FragColor = uFondo.a > 0.5 ? vec4(mix(uFondo.rgb, tinta, m), 1.0) : vec4(tinta * m, m);
}`;

// fondo: [r, g, b] para un lienzo opaco, o null para uno transparente.
// Devuelve null si no hay WebGL (el lienzo se queda vacío y la página sigue funcionando).
export const crearTerminal = (cv, { fondo = null } = {}) => {
  const gl = cv.getContext("webgl", { alpha: !fondo, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;

  const compilar = (tipo, src) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compilar(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compilar(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const u = (n) => gl.getUniformLocation(prog, n);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const textura = (unidad) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unidad);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  textura(0); // celdas
  textura(1); // atlas
  gl.uniform1i(u("uCeldas"), 0);
  gl.uniform1i(u("uAtlas"), 1);
  gl.uniform4f(u("uFondo"), ...(fondo ? [...fondo.map((v) => v / 255), 1] : [0, 0, 0, 0]));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  const lapiz = document.createElement("canvas").getContext("2d");
  const t = {
    W: 0, H: 0, cw: 0, ch: 0, dpr: 1, ox: 0, oy: 0,
    celdas: null, // Uint32Array: glifo | r << 8 | g << 16 | b << 24

    // Ajusta el lienzo a su tamaño en pantalla y rehace rejilla y atlas para esa fuente.
    // centrar: la rejilla usa solo celdas enteras y se centra (si no, cubre todo y la última se recorta).
    medir(font, centrar = false) {
      const wPx = cv.clientWidth, hPx = cv.clientHeight;
      if (!wPx || !hPx || t.muerta) return false;
      const dpr = (t.dpr = Math.min(window.devicePixelRatio || 1, 2));
      cv.width = Math.round(wPx * dpr);
      cv.height = Math.round(hPx * dpr);
      lapiz.font = `${font}px ${FAMILIA}`;
      t.cw = lapiz.measureText("M").width;
      t.ch = Math.round(font * 1.2);
      t.W = centrar ? Math.floor(wPx / t.cw) : Math.ceil(wPx / t.cw);
      t.H = centrar ? Math.floor(hPx / t.ch) : Math.ceil(hPx / t.ch);
      t.ox = centrar ? (wPx - t.W * t.cw) / 2 : 0;
      t.oy = centrar ? (hPx - t.H * t.ch) / 2 : 0;
      t.celdas = new Uint32Array(t.W * t.H);

      // atlas: una fila de glifos blancos; solo se usa su cobertura (alfa)
      const aw = Math.ceil(t.cw * dpr), ah = Math.ceil(t.ch * dpr);
      const at = document.createElement("canvas");
      at.width = aw * GLIFOS.length;
      at.height = ah;
      const g = at.getContext("2d");
      g.font = `${font * dpr}px ${FAMILIA}`;
      g.textBaseline = "top";
      g.fillStyle = "#fff";
      for (let i = 1; i < GLIFOS.length; i++) {
        g.save();
        g.beginPath();
        g.rect(i * aw, 0, aw, ah);
        g.clip();
        g.fillText(GLIFOS[i], i * aw, dpr);
        g.restore();
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, at);
      gl.activeTexture(gl.TEXTURE0);

      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(u("uRes"), cv.width, cv.height);
      gl.uniform2f(u("uCelda"), t.cw * dpr, t.ch * dpr);
      gl.uniform2f(u("uRejilla"), t.W, t.H);
      gl.uniform2f(u("uTesela"), aw, ah);
      gl.uniform2f(u("uOrigen"), Math.round(t.ox * dpr), Math.round(t.oy * dpr));
      gl.uniform1f(u("uAnchoAtlas"), at.width);
      return true;
    },

    // Ancho de "M" con la fuente actual: sirve para saber si la fuente web ya cargó.
    anchoM(font) {
      lapiz.font = `${font}px ${FAMILIA}`;
      return lapiz.measureText("M").width;
    },

    pintar() {
      if (!t.celdas) return;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, t.W, t.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(t.celdas.buffer));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    // No se libera nada de WebGL a mano: el mismo lienzo puede volver a montarse (StrictMode) y
    // getContext devuelve el mismo contexto. Solo se marca como muerta para ignorar llamadas tardías.
    destruir() {
      t.celdas = null;
      t.muerta = true;
    },
  };
  return t;
};
