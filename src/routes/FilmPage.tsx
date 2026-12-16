import { useParams } from "react-router";
import films from "../data/films.snapshot.json";
import { NotFoundPage } from "./NotFoundPage";

export function FilmPage() {
  const { filmId } = useParams();
  const film = films.find(({ id }) => id === filmId);

  return film ? <h1>{film.title}</h1> : <NotFoundPage />;
}
