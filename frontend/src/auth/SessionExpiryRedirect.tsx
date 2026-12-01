import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { sessionExpiry } from "./sessionExpiry";

/** Mounted inside BrowserRouter. AuthProvider sits above the router, so it cannot navigate. */
export function SessionExpiryRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    return sessionExpiry.subscribe(() => {
      navigate("/login", { replace: true });
    });
  }, [navigate]);

  return null;
}
