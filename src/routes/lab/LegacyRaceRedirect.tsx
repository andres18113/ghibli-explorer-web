import { Navigate, useLocation } from "react-router";

export function LegacyRaceRedirect() {
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  const algorithms = params.get("algorithms");

  if (algorithms === null) return <Navigate to={{ pathname: "/sorting-lab", search, hash }} replace />;

  params.delete("algorithms");
  const [main, ...extra] = algorithms.split(",").filter(Boolean);
  if (main) {
    params.set("algorithm", main);
    if (extra.length) params.set("compare", extra.join(","));
    else params.delete("compare");
  }
  return <Navigate to={{ pathname: "/sorting-lab", search: params.toString(), hash }} replace />;
}
