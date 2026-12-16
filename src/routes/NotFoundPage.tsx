import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <>
      <h1>Page not found</h1>
      <Link to="/">Return to the explorer</Link>
    </>
  );
}
