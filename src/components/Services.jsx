import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import AsciiSolid from "./ascii/AsciiSolid";
import SectionHead from "./ascii/SectionHead";
import { movimientoReducido } from "./ascii/nucleo";
import "./Services.css";

// Un cuerpo del espacio por servicio, en el mismo orden que t.services.items:
// webs = planeta con anillos, APIs = sistema orbital, automatizaciones = púlsar, dedicados = cometa.
const FORMAS = ["planeta", "orbital", "pulsar", "cometa"];
const CADA = 4600;

const Services = () => {
  const { t } = useLanguage();
  const [activa, setActiva] = useState(0);
  const [manual, setManual] = useState(false);
  const ref = useRef(null);

  // Mientras nadie apunta a un servicio, la escena va pasando sola de uno a otro (solo si está en pantalla).
  useEffect(() => {
    if (manual || movimientoReducido()) return;
    let id = 0;
    const io = new IntersectionObserver(([e]) => {
      clearInterval(id);
      if (e.isIntersecting) id = setInterval(() => setActiva((a) => (a + 1) % FORMAS.length), CADA);
    });
    io.observe(ref.current);
    return () => {
      clearInterval(id);
      io.disconnect();
    };
  }, [manual]);

  const elegir = (i) => {
    setManual(true);
    setActiva(i);
  };

  return (
    <section id="services" className="section" ref={ref}>
      <div className="container">
        <SectionHead n="02" label={t.services.label} title={t.services.title} />
        <div className="services-layout">
          <div className="services-grid" data-g="caja" onMouseLeave={() => setManual(false)}>
            {t.services.items.map((s, i) => (
              <div
                key={i}
                className={`service ${activa === i ? "activa" : ""}`}
                onMouseEnter={() => elegir(i)}
                onClick={() => elegir(i)}
              >
                <span className="service-num mono" aria-hidden="true">
                  {`0${i + 1}`}
                </span>
                <h3>{s.name}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
          <div className="services-escena" data-g>
            <AsciiSolid formas={FORMAS} activa={activa} fontSize={9} />
            <p className="services-pie mono" aria-hidden="true">
              <span>{`0${activa + 1}/04`}</span> {t.services.items[activa].name.toLowerCase()}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Services;
