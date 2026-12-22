import { render } from "preact";
import "@fontsource/prompt/thai-500.css";
import "@fontsource/prompt/thai-600.css";
import "@fontsource/prompt/thai-700.css";
import "@fontsource/prompt/latin-600.css";
import "@fontsource/prompt/latin-700.css";
import "@fontsource/sarabun/thai-400.css";
import "@fontsource/sarabun/thai-600.css";
import "@fontsource/sarabun/latin-400.css";
import "@fontsource/sarabun/latin-600.css";
import "./styles/tokens.css";
import "./styles/app.css";
import { App } from "./App.tsx";

const root = document.getElementById("app");
if (root) render(<App chatApiUrl={import.meta.env.VITE_CHAT_API_URL} />, root);
