// Envio do código. Em modo de teste, o código também aparece na tela, e uma falha no envio não bloqueia.
import nodemailer from "nodemailer";

export function modoTeste() {
  return process.env.MOSTRAR_CODIGO_NA_TELA === "sim";
}

export async function enviarCodigo(para, codigo, nomeOrganizacao) {
  if (!process.env.EMAIL_USUARIO || !process.env.EMAIL_SENHA_APP) {
    if (modoTeste()) return false;
    throw new Error("envio não configurado");
  }
  try {
  const transporte = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: process.env.EMAIL_USUARIO, pass: process.env.EMAIL_SENHA_APP },
    logger: false,
    debug: false,
  });
  await transporte.sendMail({
    from: `"Autoria do Futuro" <${process.env.EMAIL_USUARIO}>`,
    to: para,
    subject: `Seu código para a escuta da ${nomeOrganizacao}`,
    text:
      `Seu código de entrada é: ${codigo}\n\n` +
      `Ele vale para uma única entrada. Depois de entrar, você recebe uma chave própria para voltar quando quiser. ` +
      `Este código não liga você às suas respostas.\n\nAutoria do Futuro`,
  });
  } catch (e) {
    if (modoTeste()) { console.error("Falha no envio do e-mail:", e?.code || e?.responseCode || "erro"); return false; }
    throw e;
  }
  return true;
}

// Aviso ao facilitador (por exemplo, quando a contratante confirma o pedido). Uma falha aqui não bloqueia nada.
export async function avisarFacilitador(assunto, texto) {
  if (!process.env.EMAIL_USUARIO || !process.env.EMAIL_SENHA_APP) return false;
  try {
    const transporte = nodemailer.createTransport({
      host: "smtp.gmail.com", port: 465, secure: true,
      auth: { user: process.env.EMAIL_USUARIO, pass: process.env.EMAIL_SENHA_APP },
    });
    await transporte.sendMail({ from: `"Escuta · Autoria do Futuro" <${process.env.EMAIL_USUARIO}>`, to: process.env.EMAIL_USUARIO, subject: assunto, text: texto });
    return true;
  } catch {
    return false;
  }
}
