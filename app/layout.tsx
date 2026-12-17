import "@fontsource-variable/manrope/index.css";
import "./style.css";
export const metadata = {
  title: "Volta | Tecnología en Perú",
  description:
    "Explora audífonos, celulares, relojes y laptops en Volta, tienda de tecnología de demostración.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try {document.documentElement.dataset.theme = localStorage.getItem("volta-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")} catch {}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
