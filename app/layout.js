import "./globals.css";

export const metadata = {
  title: "Escuta · Autoria do Futuro",
  robots: { index: false, follow: false },
};
export const viewport = { width: "device-width", initialScale: 1 };

export default function Layout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
