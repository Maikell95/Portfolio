import AsciiDecode from "./AsciiDecode";
import { RAMPA } from "./nucleo";

// Cabecera de sección: número, etiqueta en mono, una regla hecha de caracteres y, al final,
// la rampa de luminancia con la que está dibujado todo lo demás. Sustituye al borde superior.
const REGLA = "─".repeat(260);

const SectionHead = ({ n, label, title, children }) => (
  <header className="section-head" data-g>
    <p className="section-label">
      <span className="section-num">{n}</span>
      <AsciiDecode text={label} />
      <span className="ascii-rule" aria-hidden="true">{REGLA}</span>
      <span className="ascii-rampa" aria-hidden="true">{RAMPA.trim()}</span>
    </p>
    <h2 className="section-title">{title}</h2>
    {children}
  </header>
);

export default SectionHead;
