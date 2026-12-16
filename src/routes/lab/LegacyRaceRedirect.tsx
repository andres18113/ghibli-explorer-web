import { Navigate, useLocation } from "react-router";

export function LegacyRaceRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: "/sorting-lab", search, hash }} replace />;
}
