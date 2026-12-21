import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/manrope";
import App from "./App";
import { Toaster } from "@/components/ui/sonner";
import "./index.css";
import "./atlas.css";
import "./themes.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <Toaster />
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
