"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import Entrada from "../entrada";

// O segredo é criado aqui no seu navegador. Ele não passa pelo servidor nem por ninguém.
function novoSegredo() {
  const alfa = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const b = crypto.getRandomValues(new Uint8Array(32));
  return [...b].map((x) => alfa[x % 32]).join("");
}

function Config() {
  const [segredo, setSegredo] = useState("");
  const [qr, setQr] = useState("");
  useEffect(() => {
    const s = novoSegredo();
    setSegredo(s);
    QRCode.toDataURL(`otpauth://totp/Escuta:facilitador?secret=${s}&issuer=Autoria%20do%20Futuro&digits=6&period=30`, { width: 240, margin: 1 }).then(setQr);
  }, []);
  return (
    <main>
      <h1>Configurar o segundo fator</h1>
      <div className="cartao">
        <p><b>1.</b> No celular, abra o app <b>Google Authenticator</b> (instale se não tiver), toque em <b>+</b> e em <b>Ler código QR</b>. Aponte para o código abaixo.</p>
        {qr && <img src={qr} alt="Código QR do segundo fator" width="240" height="240" />}
      </div>
      <div className="cartao">
        <p><b>2.</b> Copie o segredo abaixo e guarde no Google Senhas.</p>
        <p style={{ fontFamily: "monospace", wordBreak: "break-all", background: "#EEF1F4", padding: 10, borderRadius: 8 }}>{segredo}</p>
        <button className="secundario" onClick={() => navigator.clipboard?.writeText(segredo)}>Copiar segredo</button>
      </div>
      <div className="cartao">
        <p><b>3.</b> No Netlify, crie a variável <b>ADMIN_TOTP_SEGREDO</b> com esse segredo, marcando "Contains secret values".</p>
        <p className="suave">Não recarregue esta página antes de terminar: cada carregamento cria um segredo novo.</p>
      </div>
    </main>
  );
}

export default function Pagina() {
  return <Entrada><Config /></Entrada>;
}
