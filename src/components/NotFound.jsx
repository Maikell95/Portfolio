import { useEffect, useRef } from "react";
import { FiArrowLeft } from "react-icons/fi";
import { useLanguage } from "../context/LanguageContext";
import Cosmos from "./ascii/Cosmos";
import { gravedad } from "./ascii/gravedad";
import { movimientoReducido } from "./ascii/nucleo";
import "./NotFound.css";

const ANCLAS = [[-11, -7], [4, -7.6], [-12, 6.4], [5, 7]];
const ANCLAS_MOVIL = [[-8, -6], [-7.5, 6], [-3, -7]];
// El fondo se apaga hacia abajo, donde queda el texto.
const velo = (fx, fy) => {
  const t = Math.max(0, Math.min(1, (fy - 0.5) / 0.24));
  return 1 - 0.88 * t * t * (3 - 2 * t);
};
const BASE = import.meta.env.BASE_URL;

// 404: el agujero escupe una página entera... y se la traga delante de ti, pieza a pieza.
// Al final solo devuelve el mensaje y el enlace de vuelta. Misma gravedad que el resto del sitio,
// pero aquí la dirige un guion en vez del scroll. Con movimiento reducido todo queda quieto y visible.
const NotFound = () => {
  const { t, language, toggleLanguage } = useLanguage();
  const raiz = useRef(null);

  useEffect(() => {
    if (movimientoReducido()) return;
    const q = (sel) => [...raiz.current.querySelectorAll(sel)];
    const relojes = [];
    const luego = (ms, fn) => relojes.push(setTimeout(fn, ms));
    const todo = q("[data-g]");
    todo.forEach((el) => el.classList.add("g-fuera"));
    // Ritmo lento, el del disco: cada pieza se escribe letra a letra antes de que llegue la siguiente.
    // (escupe ~2 s · se lee ~2,5 s · se la traga ~3 s · devuelve lo esencial: ~11 s en total;
    // quien llega a una página rota no debe esperar mucho al botón de volver)
    todo.forEach((el, i) => luego(500 + i * 300, () => gravedad.entra(el)));
    const t0 = 500 + todo.length * 300 + 2500;
    const presa = q("[data-g-presa]");
    presa.forEach((el, i) => luego(t0 + i * 650, () => gravedad.sale(el, { agujero: true })));
    const t1 = t0 + presa.length * 650 + 1200;
    q("[data-g-vuelve]").forEach((el, i) => luego(t1 + i * 400, () => gravedad.entra(el)));
    return () => relojes.forEach(clearTimeout);
  }, []);

  const secciones = [t.nav.work, t.nav.services, t.nav.about, t.nav.contact];
  return (
    <main className="nf" ref={raiz}>
      <Cosmos
        observar={false}
        centro={[0.5, 0.33]}
        centroMovil={[0.5, 0.27]}
        span={0.62}
        spanMovil={1.5}
        elev={0.38}
        roll={-0.12}
        velo={velo}
        atenuarScroll={false}
        frases={t.notFound.phrases}
        anclas={ANCLAS}
        anclasMovil={ANCLAS_MOVIL}
      />
      <nav className="nf-nav" data-g data-g-manual data-g-presa>
        <a href={BASE} className="logo">
          Maikel Ferrer
        </a>
        <span className="nf-enlaces">
          {secciones.map((s) => (
            <span key={s}>{s}</span>
          ))}
        </span>
      </nav>
      <button
        className="nav-button mono nf-idioma"
        onClick={toggleLanguage}
        title={language === "es" ? "Switch to English" : "Cambiar a español"}
      >
        {language === "es" ? "EN" : "ES"}
      </button>
      <div className="nf-texto">
        <p className="nf-codigo mono" data-g data-g-manual data-g-presa data-g-vuelve>
          [ 404 ]
        </p>
        <h1 data-g data-g-manual data-g-presa data-g-vuelve>
          {t.notFound.title}
        </h1>
        <p className="nf-parrafo" data-g data-g-manual data-g-presa>
          {t.notFound.text}
        </p>
        <div data-g data-g-manual data-g-presa data-g-vuelve>
          <a href={BASE} className="btn btn-primary">
            <FiArrowLeft className="btn-icon" aria-hidden="true" /> {t.notFound.back}
          </a>
        </div>
        <p className="nf-pie mono" data-g data-g-manual data-g-presa>
          © {new Date().getFullYear()} Maikel Ferrer · {t.footer.location}
        </p>
      </div>
    </main>
  );
};

export default NotFound;
