// Envio do código. Em modo de teste, o código aparece na tela e nenhum e-mail sai.
import nodemailer from "nodemailer";

export function modoTeste() {
  return process.env.MOSTRAR_CODIGO_NA_TELA === "sim";
}

export async function enviarCodigo(para, codigo, nomeOrganizacao) {
  if (modoTeste()) return;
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
}
