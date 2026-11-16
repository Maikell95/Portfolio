import { useLanguage } from "../context/LanguageContext";
import { RAMPA } from "./ascii/nucleo";
import "./Footer.css";

const Footer = () => {
  const { t } = useLanguage();

  return (
    <footer className="footer">
      <div className="container footer-colofon mono" data-g>
        <span className="ascii-rampa" aria-hidden="true">{RAMPA.trim()}</span>
        <span>{t.footer.colophon}</span>
      </div>
      <div className="container footer-inner mono">
        <span>© {new Date().getFullYear()} Maikel Ferrer</span>
        <span>{t.footer.location}</span>
      </div>
    </footer>
  );
};

export default Footer;
