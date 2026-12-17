"use client";
import { useLanguage } from "./language";
import { useState } from "react";
import type { User } from "@supabase/supabase-js";
import { cloud } from "./cloud";
export default function Account({
  user,
  history,
}: {
  user: User | null;
  history: () => void;
}) {
  const { t } = useLanguage();
  const [signup, register] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, tell] = useState("");
  const [email, setEmail] = useState("");
  const [resend, enable] = useState(false);
  const displayName =
    typeof user?.user_metadata.display_name === "string"
      ? user.user_metadata.display_name
      : "";
  async function submit(action: "save" | "resend" | "exit", form?: FormData) {
    if (!cloud || busy) return;
    setBusy(true);
    tell("");
    const emailRedirectTo = location.origin + "/";
    const name = String(form?.get("name") ?? "").trim();
    const password = String(form?.get("password") ?? "");
    try {
      if (action === "exit") {
        const { error } = await cloud.auth.signOut({ scope: "local" });
        if (error) throw error;
      } else if (action === "resend") {
        const { error } = await cloud.auth.resend({
          type: "signup",
          email,
          options: { emailRedirectTo },
        });
        if (error) throw error;
        tell("Revisa tu correo y abre solo el enlace más reciente.");
      } else if (user) {
        const { error } = await cloud.auth.updateUser({
          data: { display_name: name },
        });
        if (error) throw error;
        tell("Perfil actualizado.");
      } else if (signup) {
        const { data, error } = await cloud.auth.signUp({
          email,
          password,
          options: { emailRedirectTo, data: { display_name: name } },
        });
        if (error) throw error;
        if (!data.session) {
          enable(true);
          register(false);
          tell(
            "Revisa tu correo para confirmar la cuenta. Después podrás iniciar sesión.",
          );
        }
      } else {
        const { error } = await cloud.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }
    } catch (ex) {
      const code = (ex as { code?: string }).code;
      if (code === "email_not_confirmed") enable(true);
      tell(
        code === "invalid_credentials"
          ? "Correo o contraseña incorrectos."
          : code === "email_not_confirmed"
            ? "Confirma tu correo antes de ingresar."
            : code === "weak_password"
              ? "Elige una contraseña más segura."
              : code?.startsWith("over_")
                ? "Demasiados intentos. Espera unos minutos."
                : "No pudimos completar la solicitud. Revisa la conexión e inténtalo otra vez.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit("save", new FormData(e.currentTarget));
      }}
    >
      {user ? (
        <p className="email">{user.email}</p>
      ) : (
        <p>
          {signup
            ? t(
                "Crea tu cuenta para consultar tus pedidos desde cualquier dispositivo.",
              )
            : t(
                "Inicia sesión para guardar tus compras de prueba en tu cuenta.",
              )}
        </p>
      )}
      {(user || signup) && (
        <label>
          {t("Nombre")}
          <input
            required
            name="name"
            autoComplete="name"
            pattern=".*\S.*"
            maxLength={60}
            defaultValue={displayName}
          />
        </label>
      )}
      {!user && (
        <>
          <label>
            {t("Correo electrónico")}
            <input
              required
              type="email"
              value={email}
              autoComplete="email"
              onChange={(e) => {
                setEmail(e.target.value);
                enable(false);
              }}
            />
          </label>
          <label>
            {t("Contraseña")}
            <input
              key={String(signup)}
              name="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              placeholder={signup ? t("Mínimo 8 caracteres") : ""}
              required
              minLength={signup ? 8 : 1}
            />
          </label>
        </>
      )}
      {message && <p role="status">{t(message)}</p>}
      <button disabled={busy} className="primary">
        {busy
          ? t("Un momento…")
          : user
            ? t("Guardar perfil")
            : signup
              ? t("Crear cuenta")
              : t("Iniciar sesión")}
      </button>
      {user ? (
        <>
          <button type="button" onClick={history}>
            {t("Mis pedidos")}
          </button>
          <button disabled={busy} type="button" onClick={() => submit("exit")}>
            {t("Cerrar sesión")}
          </button>
        </>
      ) : (
        <>
          {resend && (
            <button
              type="button"
              disabled={busy}
              onClick={() => submit("resend")}
            >
              {t("Reenviar confirmación")}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              register(!signup);
              tell("");
              enable(false);
            }}
          >
            {signup ? t("Volver al inicio de sesión") : t("Crear cuenta")}
          </button>
        </>
      )}
    </form>
  );
}
