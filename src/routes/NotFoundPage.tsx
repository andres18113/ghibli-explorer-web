import { Link } from "react-router";
import { Cloud } from "../ui/art";

export function NotFoundPage() {
  return (
    <section className="sky not-found" aria-labelledby="nf-title">
      <Cloud className="cloud" width={360} seed={2} style={{ left: "8%", top: "18%" }} />
      <Cloud className="cloud" width={260} seed={5} style={{ right: "10%", top: "8%" }} />
      <div className="page not-found-inner">
        <h1 id="nf-title">Lost in the clouds</h1>
        <p>There’s no page at this address. The films and the Sorting Lab are still where you left them.</p>
        <div className="hero-actions">
          <Link className="button button-primary" to="/">Browse the films</Link>
          <Link className="button" to="/sorting-lab">Open the Sorting Lab</Link>
        </div>
      </div>
    </section>
  );
}
