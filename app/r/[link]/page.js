import Conversa from "./conversa";

export default async function Pagina({ params }) {
  const { link } = await params;
  return <Conversa link={link} />;
}
