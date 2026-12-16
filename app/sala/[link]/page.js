import Sala from "./sala";

export const metadata = { title: "Dinâmica em sala · Autoria do Futuro" };

export default async function Pagina({ params }) {
  const { link } = await params;
  return <Sala link={link} />;
}
