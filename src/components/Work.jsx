import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiDownload, FiExternalLink, FiGithub } from "react-icons/fi";
import { useLanguage } from "../context/LanguageContext";
import SectionHead from "./ascii/SectionHead";
import { gravedad } from "./ascii/gravedad";
import "./Work.css";

const BASE = import.meta.env.BASE_URL;

const categories = ["webs", "apis", "automations", "minecraft", "apps"];

// Proyectos estrella: se muestran en grande arriba, en este orden. El resto va a la lista con filtros.
const ESTRELLA = ["cobble-quest-web", "atencion-rag", "radar-empleo"];

const projects = [
  {
    id: "cobble-quest-web",
    name: "Cobble Quest · Web",
    categories: ["minecraft", "webs"],
    kind: { es: "Tienda para servidor de Minecraft", en: "Minecraft server store" },
    text: {
      es: "Web y tienda de un servidor de Cobblemon que está funcionando. Tiene catálogo, carrito, pago con PayPal o tarjeta, rangos y los jugadores conectados en vivo. La wiki de Pokémon se genera sola a partir del repositorio oficial de Cobblemon.",
      en: "Website and store for a live Cobblemon server. Catalog, cart and PayPal or card checkout, ranks, a Pokémon wiki generated from the official Cobblemon repository and live online players.",
    },
    stack: "React 19 · TypeScript · Vite · Tailwind · PayPal JS SDK",
    image: `${BASE}images/cobblequest.jpg`,
    links: [
      { type: "demo", href: "https://store.wrquest.xyz" },
      { type: "code", href: "https://github.com/Maikell95/Cobble-Quest-Net-Frontend" },
    ],
  },
  {
    id: "cobble-quest-api",
    name: "Cobble Quest · API",
    categories: ["apis", "minecraft"],
    kind: { es: "Backend con entrega automática", en: "Backend with automatic delivery" },
    text: {
      es: "La API que hay detrás de la tienda. Cuando se confirma el pago, el servidor decide qué entregar (el precio nunca se toma del navegador) y ejecuta los comandos en todos los servidores de la red con el panel Pelican. El jugador recibe lo que compró al momento y nadie tiene que entregarlo a mano.",
      en: "The API behind the store. It captures the payment, decides server-side which commands to run, never trusting what the browser sends, and executes them on every server in the network through the Pelican panel. Players get what they bought instantly and nobody delivers anything by hand.",
    },
    stack: "Node.js · Express 5 · TypeScript · Supabase · PayPal · Stripe · Pelican API",
    preview: {
      title: "POST /api/payments/capture-order",
      lines: [
        { es: "✓ pago capturado · PayPal", en: "✓ payment captured · PayPal" },
        "→ give Steve pokemon:rare_candy 8",
        "→ lp user Steve parent add vip",
        { es: "✓ entregado en lobby, juego y proxy", en: "✓ delivered to lobby, game and proxy" },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/Cobble-Quest-Net-Backend" }],
  },
  {
    id: "captacion-clientes",
    name: { es: "Captación de clientes", en: "Lead capture" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n + IA", en: "n8n + AI automation" },
    text: {
      es: "Cada mensaje que llega por el formulario de este portafolio pasa por aquí. La IA saca qué tipo de trabajo es, el presupuesto y el plazo, y le pone una nota del 1 al 10. El cliente recibe respuesta al momento en su idioma y a mí me llega el aviso. Si el flujo se repite, no duplica nada.",
      en: "Every message from this portfolio's contact form becomes a lead: AI extracts the type of work, budget and timeline and scores it from 1 to 10. It gets stored, the client gets an instant reply in their language and I get notified. Re-runs never duplicate anything.",
    },
    stack: "n8n · EmailJS · IMAP · SMTP · OpenRouter · Data Tables · Telegram",
    preview: {
      title: { es: "🟢 Lead bueno · 8/10 · web", en: "🟢 Good lead · 8/10 · web" },
      lines: [
        { es: "Raul <raul@ejemplo.com>", en: "Raul <raul@example.com>" },
        { es: "💰 200 USD · web para su negocio", en: "💰 200 USD · website for his business" },
        { es: "✉️ Ya le llegó la respuesta automática", en: "✉️ Auto-reply already sent" },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/captacion-clientes" }],
  },
  {
    id: "atencion-rag",
    featured: true,
    name: { es: "Atención al cliente con IA (RAG)", en: "AI customer support (RAG)" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n + IA", en: "n8n + AI automation" },
    text: {
      es: "Asistente que contesta a los clientes con la información del negocio: horarios, precios, políticas. Le subes los documentos y busca en ellos lo que le preguntan. Recuerda la conversación, responde en el idioma del cliente y, si no sabe algo o le piden hablar con una persona, me avisa por Telegram.",
      en: "An assistant that answers customers using only the business's own information: hours, prices, policies. You upload documents and it searches them by meaning. It remembers the conversation, replies in the customer's language and, if it doesn't know or they ask for a person, pings me on Telegram.",
    },
    stack: "n8n · Supabase · pgvector · Edge Functions · OpenRouter · Telegram",
    preview: {
      title: { es: "Chat del negocio", en: "Business chat" },
      lines: [
        { es: "Cliente: ¿Abrís los sábados?", en: "Customer: Are you open on Saturdays?" },
        { es: "Asistente: Sí, de 10:00 a 14:00.", en: "Assistant: Yes, from 10:00 to 14:00." },
        { es: "Cliente: ¿y el domingo?", en: "Customer: and on Sunday?" },
        { es: "Asistente: Los domingos cerramos.", en: "Assistant: We're closed on Sundays." },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/atencion-rag" }],
  },
  {
    id: "devoluciones",
    name: { es: "Devoluciones", en: "Returns" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n + IA", en: "n8n + AI automation" },
    text: {
      es: "Formulario de devolución para una tienda. Comprueba que el pedido existe y está en plazo, la IA clasifica el motivo y las reglas de la tienda deciden si toca cambio o reembolso. El cliente recibe su número por correo, al equipo le llega el aviso y al resolverla se le notifica al cliente.",
      en: "Return request form for a store. It checks the order exists and is within the return window, AI classifies the reason and the store's rules decide between exchange or refund. The customer gets their number by email, the team gets notified and the customer hears back when it's resolved.",
    },
    stack: "n8n · Form · OpenRouter · Data Tables · SMTP · Telegram",
    preview: {
      title: { es: "📦 Devolución nueva · DEV-261014-GBA7", en: "📦 New return · DEV-261014-GBA7" },
      lines: [
        { es: "Pedido PED-1004 · hace 16 días", en: "Order PED-1004 · 16 days ago" },
        { es: "Motivo: defectuoso · 📷 1 foto", en: "Reason: defective · 📷 1 photo" },
        { es: "💡 Propuesta: reembolso", en: "💡 Proposal: refund" },
        { es: "✉️ Confirmación enviada al cliente", en: "✉️ Confirmation sent to the customer" },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/devoluciones" }],
  },
  {
    id: "inventario-stock",
    name: { es: "Inventario con stock bajo", en: "Low-stock inventory" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n", en: "n8n automation" },
    text: {
      es: "Cada venta, entrada o ajuste actualiza el stock y queda registrado. Si un producto baja del mínimo avisa al momento, una sola vez al día. Cada mañana manda lo que falta, cuántos días aguanta y el pedido sugerido para cada proveedor. Si todo está bien, no manda nada.",
      en: "Every sale, restock or adjustment updates stock and gets logged. When a product drops below its minimum it alerts right away, once a day at most. Every morning it sends what's running low, how many days it lasts and the suggested order per supplier. If everything's fine, it stays quiet.",
    },
    stack: "n8n · Webhook · Data Tables · Schedule · Telegram",
    preview: {
      title: { es: "🟠 Stock bajo · ACC-002", en: "🟠 Low stock · ACC-002" },
      lines: [
        { es: "Quedan 7 (mínimo 8) tras venta de 5", en: "7 left (minimum 8) after selling 5" },
        { es: "Cobertura ≈ 10 días · TecnoHogar", en: "Lasts ≈ 10 days · TecnoHogar" },
        { es: "Sugerido pedir: 21 u (325,50 €)", en: "Suggested order: 21 units (€325.50)" },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/inventario-stock" }],
  },
  {
    id: "lector-documentos",
    name: { es: "Lector de documentos", en: "Document reader" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n + IA", en: "n8n + AI automation" },
    text: {
      es: "Le subes un contrato, una factura o un informe (PDF, DOCX o TXT) y te saca lo importante: un resumen, las fechas, los importes, los riesgos y qué conviene preguntar. Los documentos largos los lee por partes, y si el PDF es una foto escaneada o está vacío, te avisa.",
      en: "Upload a contract, invoice or report as PDF, DOCX or TXT and get back what matters: summary, dates and deadlines, amounts, risks and questions worth asking. Long documents are read in parts. If the PDF is scanned or empty, it tells you plainly.",
    },
    stack: "n8n · Form · Extract From File · OpenRouter · Data Tables · Telegram",
    preview: {
      title: { es: "📄 Contrato de desarrollo web", en: "📄 Web development contract" },
      lines: [
        { es: "• 18.500 € en pagos por hitos", en: "• €18,500 paid by milestones" },
        { es: "• Mantenimiento con renovación automática", en: "• Maintenance renews automatically" },
        { es: "⚠️ Cancelar antes de 12 meses: 50 % pendiente", en: "⚠️ Cancel before 12 months: 50% of the rest" },
        { es: "❓ ¿Se firman los anexos antes de empezar?", en: "❓ Are the annexes signed before starting?" },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/lector-documentos" }],
  },
  {
    id: "analizador-excel",
    name: { es: "Analizador de Excel", en: "Excel analyzer" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n + IA", en: "n8n + AI automation" },
    text: {
      es: "Le mando una hoja de cálculo a mi bot de Telegram y me explica qué tiene: los datos, qué calcula cada fórmula, de qué hoja viene cada cosa y dónde hay errores. Los números los saca el código y la IA solo los explica, para que no se invente nada. Si escribo una pregunta junto al archivo, la contesta primero.",
      en: "I send a spreadsheet to my Telegram bot and it explains everything inside: what data it holds, what each formula calculates, which sheet feeds which, and what's broken. The numbers come from code and the AI only explains them, so nothing is made up. The message text is the question, and it answers that first.",
    },
    stack: "n8n · Telegram · JavaScript · OpenRouter · Data Tables",
    preview: {
      title: { es: "📊 ventas_2026.xlsx", en: "📊 sales_2026.xlsx" },
      lines: [
        { es: "• 3 hojas, 1.240 filas, 412 fórmulas en 6 patrones", en: "• 3 sheets, 1,240 rows, 412 formulas in 6 patterns" },
        { es: "• Ventas!H = Cantidad × Precio (119 filas)", en: "• Sales!H = Quantity × Price (119 rows)" },
        { es: "⚠️ 3 celdas con #¡REF! en Resumen", en: "⚠️ 3 cells with #REF! in Summary" },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/analizador-excel" }],
  },
  {
    id: "radar-empleo",
    name: { es: "Radar de empleo", en: "Job radar" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n", en: "n8n automation" },
    text: {
      es: "Vigila cada 30 minutos los canales de Telegram y las webs de empleo donde busco trabajo, puntúa cada oferta según mi perfil y me avisa al momento de las que encajan. Descarta las de otros países o fuera de lo mío, no repite ofertas y cada mañana a las 9 me manda el resumen.",
      en: "Every 30 minutes it checks the Telegram channels and job sites I follow, scores each offer against my profile and alerts me right away about the ones that fit. It filters out country-locked or off-profile roles, never repeats an offer and sends me a summary every morning at 9.",
    },
    stack: "n8n · Telegram · JavaScript · RSS · Schedule",
    preview: {
      title: { es: "🔔 Oferta nueva", en: "🔔 New job" },
      lines: [
        "AI Engineer · Python · RAG",
        { es: "🔥 6 puntos (IA, Python, remoto global)", en: "🔥 6 points (AI, Python, global remote)" },
        { es: "☀️ 9:00 · resumen con 4 ofertas", en: "☀️ 9:00 · summary with 4 offers" },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/radar-empleo" }],
  },
  {
    id: "lector-correos",
    name: { es: "Lector de correos", en: "Email reader" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n", en: "n8n automation" },
    text: {
      es: "Me llega mucho correo, así que esto lo filtra y solo me avisa por Telegram cuando escribe alguien que puede ser cliente. Lo obvio lo resuelven reglas simples y la IA, que es gratuita, solo revisa los casos dudosos.",
      en: "I get a lot of email. This workflow filters it and pings me on Telegram only when a potential client writes. Rules for the obvious cases, free AI only for the unclear ones, so it costs nothing to run.",
    },
    stack: "n8n · IMAP · Telegram · OpenRouter · Docker",
    preview: {
      title: { es: "Posible cliente (IA)", en: "Potential client (AI)" },
      lines: [
        { es: "De: Roberto Díaz", en: "From: Roberto Díaz" },
        { es: "Asunto: Consulta", en: "Subject: Inquiry" },
        { es: "Vi tu trabajo en GitHub y quería saber si haces sistemas de reservas…", en: "I saw your work on GitHub and wanted to know if you build booking systems…" },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/lector-correos-clientes" }],
  },
  {
    id: "vigilante-errores",
    name: { es: "Vigilante de errores", en: "Error watchdog" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n", en: "n8n automation" },
    text: {
      es: "Cuando un flujo de n8n falla, mira por qué. Si fue la conexión, lo vuelve a intentar hasta 3 veces (a los 2, 10 y 30 minutos); si es otra cosa, me avisa por Telegram enseguida. Si el mismo error se repite, avisa una sola vez cada media hora.",
      en: "When an n8n workflow fails, it decides what to do. Connection errors get retried up to 3 times, waiting 2, 10 and 30 minutes; anything else pings me on Telegram right away. A repeated failure only notifies once every 30 minutes.",
    },
    stack: "n8n · n8n REST API · Telegram",
    preview: {
      title: { es: "Fallo en n8n", en: "n8n failure" },
      lines: [
        { es: "Flujo: Lector de correos", en: "Workflow: Email reader" },
        "Error: ETIMEDOUT",
        { es: "Falló 4 veces (original + 3 reintentos).", en: "Failed 4 times (original + 3 retries)." },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/vigilante-errores" }],
  },
  {
    id: "monitor-conexion",
    name: { es: "Monitor de conexión", en: "Connection monitor" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n", en: "n8n automation" },
    text: {
      es: "Comprueba internet cada minuto. Cuando vuelve después de un corte, reinicia los flujos y relanza lo que falló mientras no había conexión. Con los apagones de aquí, me ahorra bastante trabajo perdido.",
      en: "Checks the connection every minute. When it comes back after an outage, it restarts active workflows and re-runs everything that failed while offline, so a power or network cut leaves no work behind.",
    },
    stack: "n8n · n8n REST API · Telegram",
    preview: {
      title: { es: "Conexión recuperada", en: "Connection restored" },
      lines: [
        { es: "Tras 12 min sin internet.", en: "After 12 min offline." },
        { es: "Reinicié 2 flujos.", en: "Restarted 2 workflows." },
        { es: "Relancé 5 ejecuciones.", en: "Re-ran 5 executions." },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/monitor-conexion" }],
  },
  {
    id: "asistente-telegram",
    name: { es: "Asistente de Telegram", en: "Telegram assistant" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n + IA", en: "n8n + AI automation" },
    text: {
      es: "Le pregunto a mi bot por mi n8n y responde con datos reales: qué hace cada flujo, qué falló, cuántos leads llegaron o qué seguimientos tengo. Un puente en Docker le pasa los mensajes, así n8n no queda expuesto a internet y solo atiende mi chat.",
      en: "I ask my bot about my n8n and it answers with real data: what each workflow does, what failed, how many leads came in or which follow-ups are due. A small Docker bridge relays the messages, so n8n is never exposed to the internet and only my chat gets answers.",
    },
    stack: "n8n · Telegram Bot API · Python · Docker · OpenRouter",
    preview: {
      title: { es: "¿Hubo errores esta semana?", en: "Any errors this week?" },
      lines: [
        { es: "Sí, 2:", en: "Yes, 2:" },
        { es: "• 12/10 · Vigilante · sin DNS (cayó internet)", en: "• 12/10 · Watchdog · no DNS (internet down)" },
        { es: "• 13/10 · Resumen · parámetro mal formado", en: "• 13/10 · Summary · malformed parameter" },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/asistente-telegram" }],
  },
  {
    id: "respaldo-diario",
    name: { es: "Respaldo diario", en: "Daily backup" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n", en: "n8n automation" },
    text: {
      es: "Cada noche guarda todos mis flujos y tablas en un repo privado de GitHub, un archivo por flujo, y solo hace commit si algo cambió, así el historial muestra cambios reales. Además me manda el .zip por Telegram.",
      en: "Every night it saves all my workflows and tables to a private GitHub repo, one file per workflow, and only commits when something changed, so the history shows real changes. It also sends me the .zip on Telegram.",
    },
    stack: "n8n · GitHub Git Data API · Telegram",
    preview: {
      title: { es: "Respaldo de n8n · 13/10", en: "n8n backup · 13/10" },
      lines: [
        { es: "7 flujos · 2 tablas", en: "7 workflows · 2 tables" },
        { es: "GitHub: cambios guardados", en: "GitHub: changes saved" },
        "respaldo-n8n-2026-10-13.zip",
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/respaldo-diario" }],
  },
  {
    id: "resumen-semanal",
    name: { es: "Resumen semanal", en: "Weekly summary" },
    categories: ["automations"],
    kind: { es: "Automatización con n8n", en: "n8n automation" },
    text: {
      es: "Los lunes me llega por Telegram cómo fue la semana: leads y cuáles siguen sin respuesta, seguimientos de clientes pendientes o vencidos, errores de cada flujo y actividad en GitHub.",
      en: "Every Monday I get a Telegram summary of the week: leads and which are still unanswered, client follow-ups due or overdue, errors per workflow and GitHub activity.",
    },
    stack: "n8n · Data Tables · GitHub API · Telegram",
    preview: {
      title: { es: "Resumen semanal", en: "Weekly summary" },
      lines: [
        { es: "📬 3 leads · 1 bueno", en: "📬 3 leads · 1 good" },
        { es: "🎯 🔴 1 seguimiento vencido", en: "🎯 🔴 1 overdue follow-up" },
        { es: "🐙 15 commits en 5 repos", en: "🐙 15 commits across 5 repos" },
      ],
    },
    links: [{ type: "code", href: "https://github.com/Maikell95/n8n_automations/tree/main/resumen-semanal" }],
  },
  {
    id: "vef",
    name: "VEF",
    categories: ["apps"],
    kind: { es: "Gestión de inventario y caja", en: "Inventory and cash management" },
    text: {
      es: "Un negocio llevaba el inventario, las ventas y los cierres de cada semana en un Excel lleno de fórmulas que dependían unas de otras. Lo pasé a una app para Windows y Android: ventas por forma de pago, compras, extracciones de caja, mercancía en consignación aparte y el cuadre semanal. Importa los datos del Excel anterior y se actualiza sola. Hoy la usan dos tiendas, cada una con su base, y estoy pasando el servidor a Rust.",
      en: "A business kept its inventory, sales and weekly closings in an Excel file full of formulas that depended on each other. I turned it into a Windows and Android app: sales by payment method, purchases, cash withdrawals, consignment stock kept separate and the weekly cash count. It imports the old Excel data and updates itself. Two stores use it today, each with its own database, and I'm moving the server to Rust.",
    },
    stack: "Rust · Axum · SQLite · Tauri 2 · Vite · Android",
    links: [],
  },
  {
    id: "midex",
    name: "MiDex",
    categories: ["apps"],
    kind: { es: "App Android", en: "Android app" },
    text: {
      es: "Pokédex para jugar competitivo, en español. Calcula daño con el motor oficial de Smogon, arma equipos y muestra speed tiers y estadísticas de uso por tier. Funciona sin internet y se actualiza cada día.",
      en: "Competitive Pokédex in Spanish. Damage calculator on Smogon's official engine, team builder, speed tiers and usage stats per tier. Works offline and updates itself daily.",
    },
    stack: "Expo · React Native · TypeScript · @smogon/calc",
    links: [
      { type: "code", href: "https://github.com/Maikell95/MiDex" },
      { type: "download", repo: "Maikell95/MiDex", href: "https://github.com/Maikell95/MiDex/releases/latest" },
    ],
  },
];

// Al cambiar de filtro la lista nueva entra escalonada (movimiento que responde a un clic).
const lista = {
  initial: {},
  animate: { transition: { staggerChildren: 0.04 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};
const fila = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.2, 0.7, 0.2, 1] } },
};

const estrella = ESTRELLA.map((id) => projects.find((p) => p.id === id)).filter(Boolean);
const resto = projects.filter((p) => !ESTRELLA.includes(p.id));
const filtros = ["all", ...categories.filter((c) => resto.some((p) => p.categories.includes(c)))];
const deFiltro = (c) => (c === "all" ? resto : resto.filter((p) => p.categories.includes(c)));
const tecnologias = (stack) => stack.split(" · ").join(", ");

// Descarga directa del APK de la última versión publicada en GitHub. Mientras carga, o si la API
// no responde, el enlace lleva a la página de la última versión, donde también se puede bajar.
const Descarga = ({ l, t }) => {
  const [apk, setApk] = useState(null);

  useEffect(() => {
    let vivo = true;
    fetch(`https://api.github.com/repos/${l.repo}/releases/latest`)
      .then((r) => (r.ok ? r.json() : null))
      .then((rel) => {
        const a = rel?.assets?.find((x) => x.name.endsWith(".apk"));
        if (vivo && a) setApk({ url: a.browser_download_url, version: rel.tag_name, mb: Math.round(a.size / 1048576) });
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [l.repo]);

  return (
    <a href={apk?.url ?? l.href} target={apk ? undefined : "_blank"} rel="noopener noreferrer" data-goatcounter-click={`descarga-${l.repo}`}>
      <FiDownload aria-hidden="true" />
      {t.work.download}
      {apk && <span className="work-version">{apk.version}, {apk.mb} MB</span>}
    </a>
  );
};

const Enlaces = ({ p, t }) => (
  <div className="work-links">
    {p.links.map((l) =>
      l.type === "download" ? (
        <Descarga key={l.href} l={l} t={t} />
      ) : (
        <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
          {l.type === "demo" ? <FiExternalLink aria-hidden="true" /> : <FiGithub aria-hidden="true" />}
          {l.type === "demo" ? t.work.demo : t.work.code}
        </a>
      ),
    )}
    {p.links.length === 0 && <span className="work-private">{t.work.private}</span>}
  </div>
);

// Proyectos destacados: la sección se queda fija y el scroll los recorre uno a uno.
// El que se va cae al agujero y el siguiente sale de él (misma gravedad que el resto de la página).
// Si alguno no cabe entero en la pantalla, no se fija nada y se muestran apilados.
const Destacados = ({ t, language, local }) => {
  const pin = useRef(null);
  const marco = useRef(null);
  const tarjetas = useRef([]);
  const [activo, setActivo] = useState(-1); // -1: fuera de pantalla · -2: sin pin, todos visibles
  const n = estrella.length;

  useEffect(() => {
    let raf = 0, cabe = true;
    // ¿Caben todas las tarjetas en la pantalla? Se mide contra la altura de la ventana (no contra
    // el marco, cuya altura depende del propio modo: eso hacía que alternara sin parar al hacer
    // scroll y la página diera saltos) y solo al cambiar de tamaño o de idioma, no en cada scroll.
    const medir = () => {
      const alto = window.innerHeight - 60; // = altura del marco fijado (100svh - 60px)
      cabe = tarjetas.current.every((c) => !c || c.offsetHeight <= alto - 56);
      pin.current?.classList.toggle("sin-pin", !cabe);
    };
    const calcular = () => {
      raf = 0;
      const el = pin.current;
      if (!el) return;
      const alto = marco.current.clientHeight;
      if (!cabe) return setActivo(-2);
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      if (r.top > vh * 0.8 || r.bottom < vh * 0.35) return setActivo(-1);
      const p = Math.max(0, Math.min(0.9999, (60 - r.top) / Math.max(1, r.height - alto)));
      setActivo(Math.floor(p * n));
    };
    const pedir = () => {
      if (!raf) raf = requestAnimationFrame(calcular);
    };
    const redimensionar = () => { medir(); pedir(); };
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", redimensionar);
    medir();
    calcular();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", redimensionar);
    };
  }, [n, language]);

  // Al cambiar de proyecto, el que se va se deshace deprisa y el nuevo empieza a formarse
  // cuando el anterior ya casi se ha ido: ocupan el mismo sitio y no deben mezclar sus letras.
  const anterior = useRef(-1);
  useEffect(() => {
    const relevo = anterior.current >= 0 && activo >= 0 && anterior.current !== activo;
    anterior.current = activo;
    const relojes = [];
    tarjetas.current.forEach((el, i) => {
      if (!el) return;
      if (activo === -2 || i === activo) {
        if (relevo) relojes.push(setTimeout(() => gravedad.entra(el, { rapida: true }), 300));
        else gravedad.entra(el);
      } else gravedad.sale(el, { rapida: relevo });
    });
    return () => relojes.forEach(clearTimeout);
  }, [activo]);

  const visible = Math.max(0, activo);
  return (
    <div className="work-pin" ref={pin} style={{ "--n": n }}>
      <div className="work-pin-marco" ref={marco}>
        <div className="container">
          <p className="work-pin-contador mono" aria-hidden="true">
            <span>{`0${visible + 1}`}</span>
            {` / 0${n}`}
            {estrella.map((p, i) => (
              <i key={p.id} className={i === visible ? "activo" : ""} />
            ))}
          </p>
          <div className="work-pin-pila">
            {estrella.map((p, i) => (
              <article key={p.id} className="work-item g-fuera" data-g="caja" data-g-manual ref={(el) => (tarjetas.current[i] = el)}>
                <div className="work-media">
                  {p.image && (
                    <img
                      src={p.image}
                      alt={local(p.name)}
                      loading="lazy"
                      decoding="async"
                      draggable="false"
                      // solo se muestra ya decodificada (ver ascii.css): sin aparecer a medio cargar
                      ref={(im) => { if (im?.complete && im.naturalWidth) im.dataset.cargada = ""; }}
                      onLoad={(e) => { e.currentTarget.dataset.cargada = ""; }}
                    />
                  )}
                  {p.preview && (
                    <div className="work-preview mono">
                      <strong>{local(p.preview.title)}</strong>
                      {p.preview.lines.map((line) => {
                        const text = local(line);
                        return <span key={text}>{text}</span>;
                      })}
                    </div>
                  )}
                </div>
                <div className="work-body">
                  <p className="work-kind">{p.kind[language]}</p>
                  <h3>{local(p.name)}</h3>
                  <p className="work-text">{p.text[language]}</p>
                  <p className="work-stack">{tecnologias(p.stack)}</p>
                  <Enlaces p={p} t={t} />
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const Work = () => {
  const { t, language } = useLanguage();
  const [activo, setActivo] = useState("all");
  const quieto = useReducedMotion();
  const local = (v) => (typeof v === "string" ? v : v[language]);
  const visibles = deFiltro(activo);

  return (
    <section id="work" className="section">
      <div className="container">
        <SectionHead n="01" label={t.work.label} title={t.work.title} />

      </div>

      <Destacados t={t} language={language} local={local} />

      <div className="container">
        <div className="work-mas">
          <h3 className="work-mas-titulo" data-g>{t.work.more}</h3>
          <div className="work-tabs" role="tablist" data-g>
            {filtros.map((c) => (
              <button
                key={c}
                role="tab"
                aria-selected={activo === c}
                className={`work-tab ${activo === c ? "active" : ""}`}
                onClick={() => setActivo(c)}
              >
                {activo === c && (
                  <motion.span
                    layoutId="work-tab-pill"
                    className="work-tab-pill"
                    transition={quieto ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="work-tab-label">{t.work.categories[c]}</span>
                <span className="work-tab-count">{deFiltro(c).length}</span>
              </button>
            ))}
          </div>

          <div className="work-lista" data-g>
          <AnimatePresence mode="wait" initial={false}>
            <motion.ul
              key={activo}
              className="work-compacta"
              role="tabpanel"
              variants={quieto ? undefined : lista}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              {visibles.map((p) => (
                <motion.li key={p.id} className="work-fila" variants={quieto ? undefined : fila}>
                  <div className="work-fila-cabecera">
                    <h4>{local(p.name)}</h4>
                    <span className="work-kind">{p.kind[language]}</span>
                  </div>
                  <p className="work-text">{p.text[language]}</p>
                  <div className="work-fila-pie">
                    <span className="work-stack">{tecnologias(p.stack)}</span>
                    <Enlaces p={p} t={t} />
                  </div>
                </motion.li>
              ))}
            </motion.ul>
          </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Work;
