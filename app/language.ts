"use client";
import { useSyncExternalStore } from "react";
import { english } from "./english";
type Language = "es" | "en";
const key = "volta-language";
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener("volta-language", notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener("volta-language", notify);
  };
}
function current(): Language {
  return localStorage.getItem(key) === "en" ? "en" : "es";
}
function setLanguage(lang: Language) {
  localStorage.setItem(key, lang);
  window.dispatchEvent(new Event("volta-language"));
}
export function translate(value: string) {
  return Object.hasOwn(english, value) ? english[value] : value;
}
export function useLanguage() {
  const lang = useSyncExternalStore(subscribe, current, () => "es" as const);
  return {
    lang,
    setLanguage,
    t: lang === "en" ? translate : (value: string) => value,
  };
}
