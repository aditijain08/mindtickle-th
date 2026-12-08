import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { AssistantProvider } from "./assistant/AssistantProvider";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Above App so the shell (side panel column, call citations) can read assistant state too. */}
    <AssistantProvider>
      <App />
    </AssistantProvider>
  </StrictMode>,
);
