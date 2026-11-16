import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { useLanguage } from "../../context/LanguageContext";
import AsciiBlackHole from "./AsciiBlackHole";
import { observarGravedad } from "./gravedad";

// Fondo fijo de la web: el agujero negro, su telemetría y las notas al margen sobre cómo está hecho.
// También pone en marcha la gravedad (los bloques [data-g] salen del agujero y vuelven a él).

// Dónde pueden aparecer las frases que caen al agujero, en radios desde su centro (fuera del texto).
const ANCLAS = [[-3.5, -7.6], [3, -8.2], [-3, 7], [4.5, 7.6], [-1, -9]];
const ANCLAS_MOVIL = [[-9, -5.4], [-8.5, 5.2], [-4, -6.2]];
const miles = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

const Cosmos = ({ frases = null, observar = true, ...agujero }) => {
  const { t } = useLanguage();
  const hud = useRef(null);
  const nota = useRef(null);
  const textos = useRef(t.hud);
  textos.current = t.hud;
  const datos = useRef(null);
  const turno = useRef(0);

  const escribirNota = useCallback(() => {
    const d = datos.current, h = textos.current;
    if (!d || !nota.current) return;
    nota.current.textContent = h.notes[turno.current % h.notes.length]
      .replace("{rayos}", miles(d.cols * d.rows))
      .replace("{celdas}", miles(d.encendidas))
      .replace("{fps}", d.fps || "—")
      .replace("{tareas}", d.absorbidas);
  }, []);

  // Telemetría: se escribe directo en el DOM para no re-renderizar React dos veces por segundo.
  const alMedir = useCallback(
    (d) => {
      datos.current = d;
      const h = textos.current;
      if (hud.current) hud.current.textContent = `[ schwarzschild ] ${d.cols}×${d.rows} ${h.cells} · ${d.fps ? `${d.fps} fps` : h.static}`;
      escribirNota();
    },
    [escribirNota],
  );

  // Las notas van rotando, con un fundido, cada pocos segundos.
  useEffect(() => {
    const id = setInterval(() => {
      const el = nota.current;
      if (!el) return;
      el.classList.add("cambia");
      setTimeout(() => {
        turno.current++;
        escribirNota();
        el.classList.remove("cambia");
      }, 450);
    }, 7000);
    return () => clearInterval(id);
  }, [escribirNota]);

  useLayoutEffect(() => (observar ? observarGravedad() : undefined), [observar]);

  return (
    <div className="cosmos" aria-hidden="true">
      <AsciiBlackHole
        className="cosmos-fondo"
        centro={[0.72, 0.47]}
        centroMovil={[0.6, 175]}
        span={0.8}
        spanMovil={1.7}
        maxEscalaMovil={30}
        frases={frases}
        anclas={ANCLAS}
        anclasMovil={ANCLAS_MOVIL}
        onStats={alMedir}
        {...agujero}
      />
      <p ref={hud} className="cosmos-hud mono" />
      <p ref={nota} className="cosmos-nota mono" />
    </div>
  );
};

export default Cosmos;
