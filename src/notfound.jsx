import React from "react";
import ReactDOM from "react-dom/client";
import { LanguageProvider } from "./context/LanguageContext";
import NotFound from "./components/NotFound.jsx";
import "./styles/index.css";
import "./components/ascii/ascii.css";

// Entrada aparte para 404.html: GitHub Pages la sirve en cualquier ruta que no exista.
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <LanguageProvider>
      <NotFound />
    </LanguageProvider>
  </React.StrictMode>,
);
