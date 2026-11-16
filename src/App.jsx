import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Work from "./components/Work";
import Services from "./components/Services";
import About from "./components/About";
import Contact from "./components/Contact";
import Footer from "./components/Footer";
import Cosmos from "./components/ascii/Cosmos";

// Cosmos es el fondo fijo: el agujero negro del que salen las secciones y al que vuelven con el scroll.
const Pagina = () => {
  const { t } = useLanguage();
  return (
    <>
      <Cosmos frases={t.hero.tasks} />
      <Navbar />
      <main>
        <Hero />
        <Work />
        <Services />
        <About />
        <Contact />
      </main>
      <Footer />
    </>
  );
};

function App() {
  return (
    <LanguageProvider>
      <Pagina />
    </LanguageProvider>
  );
}

export default App;
