"use client";
import { useLanguage } from "./language";
import { Preferences } from "./Preferences";
export default function NotFound() {
  const { t } = useLanguage();
  return (
    <main className="wrap empty">
      <Preferences />
      <h2>{t("Producto o página no disponible")}</h2>
      <a className="primary" href="/">
        {t("Volver a Volta")}
      </a>
    </main>
  );
}
