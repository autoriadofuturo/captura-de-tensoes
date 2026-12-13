import "./globals.css";
import { Libre_Caslon_Text, Inter } from "next/font/google";

const caslon = Libre_Caslon_Text({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--serif" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--sans" });

export const metadata = {
  title: "Escuta · Autoria do Futuro",
  robots: { index: false, follow: false },
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#0B1A2B" };

export default function Layout({ children }) {
  return (
    <html lang="pt-BR" className={`${caslon.variable} ${inter.variable}`}>
      <body>
        <header className="topo">
          <div className="topo-dentro">
            <p className="marca"><b>AUTORIA</b> do <i>Futuro</i></p>
            <p className="rotulo-topo">Escuta</p>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
