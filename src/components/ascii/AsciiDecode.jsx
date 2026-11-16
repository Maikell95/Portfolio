import { useEffect, useRef } from "react";
import { movimientoReducido } from "./nucleo";

// Texto que se "revela" al entrar en pantalla: empieza como ruido de la rampa de caracteres
// y se va fijando de izquierda a derecha. Se repite cuando cambia el texto (p. ej. al cambiar de idioma).
const RUIDO = ".:;-=+*x#%&@";

const AsciiDecode = ({ text, className }) => {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    el.textContent = text;
    if (movimientoReducido()) return;
    let raf = 0, t0 = 0, ultimo = 0;
    const dur = 320 + text.length * 45;
    const paso = (ahora) => {
      if (!t0) t0 = ahora;
      const fijas = Math.floor(((ahora - t0) / dur) * text.length);
      if (fijas >= text.length) {
        el.textContent = text;
        return;
      }
      if (ahora - ultimo > 45) {
        ultimo = ahora;
        let s = text.slice(0, fijas);
        for (let i = fijas; i < text.length; i++) s += text[i] === " " ? " " : RUIDO[(Math.random() * RUIDO.length) | 0];
        el.textContent = s;
      }
      raf = requestAnimationFrame(paso);
    };
    // Si su bloque sale del agujero, el descifrado espera a que lleguen sus letras.
    let reloj = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const bloque = el.closest("[data-g]");
        const espera = bloque ? parseFloat(getComputedStyle(bloque).getPropertyValue("--g-espera")) || 0 : 0;
        reloj = setTimeout(() => { raf = requestAnimationFrame(paso); }, espera * 1000);
      },
      { threshold: 0.8 },
    );
    io.observe(el);
    return () => {
      clearTimeout(reloj);
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [text]);

  return <span ref={ref} className={className} data-texto={text} />;
};

export default AsciiDecode;
