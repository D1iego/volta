"use client";
import { useLanguage } from "./language";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function Preferences() {
  const { t, lang, setLanguage } = useLanguage();
  useEffect(() => {
    document.documentElement.lang = lang === "es" ? "es-PE" : "en";
  }, [lang]);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    function sync() {
      const choice = localStorage.getItem("volta-theme");
      const enabled = choice ? choice === "dark" : media.matches;
      document.documentElement.dataset.theme = enabled ? "dark" : "light";
      setDark(enabled);
    }
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const label = dark ? t("Usar modo claro") : t("Usar modo oscuro");
  return (
    <div className="preferences">
      <div className="languages" role="group" aria-label={t("Idioma")}>
        {(["es", "en"] as const).map((code) => (
          <button
            type="button"
            key={code}
            lang={code}
            title={code === "es" ? "Español" : "English"}
            aria-pressed={lang === code}
            onClick={() => setLanguage(code)}
          >
            {code.toUpperCase()}
          </button>
        ))}
      </div>
      <button
        className="action theme"
        title={label}
        aria-label={label}
        onClick={() => {
          const next = dark ? "light" : "dark";
          localStorage.setItem("volta-theme", next);
          document.documentElement.dataset.theme = next;
          setDark(!dark);
        }}
      >
        {dark ? <Sun size={21} /> : <Moon size={21} />}
      </button>
    </div>
  );
}
