import Entrada from "../../entrada";
import PainelEncontro from "./painel";

export default async function Pagina({ params }) {
  const { id } = await params;
  return <Entrada><PainelEncontro id={id} /></Entrada>;
}
