import { useEffect, ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { readJwtLifetime } from "./readJwtLifetime";
import { sessionExpiry } from "./sessionExpiry";

type Props = {
  children: ReactNode;
  allowedRoles?: readonly string[];
};

function hasRejectedSessionToken(token: string | null): boolean {
  if (!token) return false;
  const lifetime = readJwtLifetime(token);
  return lifetime.expired || lifetime.unreadable;
}

export default function PrivateRoute({ children, allowedRoles }: Props) {
  const { isAuthenticated, loading, user, token } = useAuth();
  const rejected = hasRejectedSessionToken(token);

  useEffect(() => {
    if (rejected) sessionExpiry.expire();
  }, [rejected]);

  if (loading) {
    return null;
  }

  if (!isAuthenticated || rejected) {
    return <Navigate to="/login" replace />;
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    (!user?.role || !allowedRoles.includes(user.role))
  ) {
    return <Navigate to="/" replace />;
  }

  return children;
}
