import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { jwtDecode } from "jwt-decode";
import { readJwtLifetime } from "./readJwtLifetime";
import { sessionExpiry } from "./sessionExpiry";

type JwtPayload = {
  id: string;
  role: string;
  user?: string;
  name?: string;
  codRep: number;
  departamentos?: { departamento: { id: string; name: string } }[];
};

type AuthContextType = {
  token: string | null;
  user: JwtPayload | null;
  login: (token: string) => void;
  logout: () => void;
  isAuthenticated: boolean;
  loading: boolean;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** setTimeout delay is a 32-bit signed int. Longer waits are re-armed. */
const MAX_TIMEOUT_MS = 2_147_483_647;

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<JwtPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return sessionExpiry.subscribe(() => {
      setToken(null);
      setUser(null);
    });
  }, []);

  useEffect(() => {
    try {
      const savedToken = localStorage.getItem("token");
      if (!savedToken) return;

      const lifetime = readJwtLifetime(savedToken);
      if (lifetime.unreadable || lifetime.expired) {
        sessionExpiry.expire();
        return;
      }

      setToken(savedToken);
      setUser(jwtDecode<JwtPayload>(savedToken));
    } catch (error) {
      console.error("Erro ao decodificar token:", error);
      sessionExpiry.expire();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!token) return;

    const lifetime = readJwtLifetime(token);
    if (lifetime.unreadable || lifetime.expired) {
      sessionExpiry.expire();
      return;
    }
    if (lifetime.expSeconds === null) return;

    const expMs = lifetime.expSeconds * 1000;
    let timeoutId = 0;

    const armTimer = () => {
      const delay = expMs - Date.now();
      if (delay <= 0) {
        sessionExpiry.expire();
        return;
      }
      timeoutId = window.setTimeout(armTimer, Math.min(delay, MAX_TIMEOUT_MS));
    };

    armTimer();
    return () => window.clearTimeout(timeoutId);
  }, [token]);

  const login = (newToken: string) => {
    try {
      const lifetime = readJwtLifetime(newToken);
      if (lifetime.unreadable || lifetime.expired) {
        console.error("Erro ao logar com token inválido");
        return;
      }
      const decoded = jwtDecode<JwtPayload>(newToken);
      localStorage.setItem("token", newToken);
      setToken(newToken);
      setUser(decoded);
      sessionExpiry.resume();
    } catch (error) {
      console.error("Erro ao logar com token inválido:", error);
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  };

  const isAuthenticated = !!token && !!user;

  return (
    <AuthContext.Provider value={{ token, user, login, logout, isAuthenticated, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth precisa estar dentro do AuthProvider");
  return context;
};
