import Pedido from "./pedido";

export const metadata = { title: "Confirmação da escuta · Autoria do Futuro", robots: { index: false, follow: false } };

export default async function Pagina({ params }) {
  const { token } = await params;
  return <Pedido token={token} />;
}
