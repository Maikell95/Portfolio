import { useLanguage } from "../context/LanguageContext";
import AsciiSolid from "./ascii/AsciiSolid";
import SectionHead from "./ascii/SectionHead";
import "./About.css";

const stack = [
  "React",
  "TypeScript",
  "Node.js / Express",
  "PostgreSQL / Supabase",
  "React Native / Expo",
  "n8n",
  "KubeJS",
  "Docker",
  "Linux",
];

const CORTE = ["corte"];

const About = () => {
  const { t } = useLanguage();

  return (
    <section id="about" className="section">
      <div className="container">
        <SectionHead n="03" label={t.about.label} title={t.about.title} />
        <div className="about-inner">
          <div>
            <p className="about-text" data-g>{t.about.p1}</p>
            <p className="about-text" data-g>{t.about.p2}</p>
            <dl className="about-facts" data-g>
              <dt>{t.about.stack}</dt>
              <dd className="mono">{stack.join(", ")}</dd>
              <dt>{t.about.languages}</dt>
              <dd>{t.about.languagesValue}</dd>
            </dl>
          </div>
          {/* "Entender cómo funciona cada pieza por dentro": un planeta al que le falta un trozo; se le ven las capas y el núcleo. */}
          <div className="about-escena" data-g>
            <AsciiSolid formas={CORTE} fontSize={9} />
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
