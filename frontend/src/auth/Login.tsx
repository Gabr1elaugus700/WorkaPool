import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast, Toaster } from "sonner";
import { useAuth } from "./AuthContext";
import { mapLoginFailure } from "./mapLoginFailure";
import { sessionExpiry } from "./sessionExpiry";
import { getBaseUrl } from "@/lib/apiBase";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type AuthResponseBody = {
  token?: string;
  mustChangePassword?: boolean;
  code?: string;
};

async function readAuthResponse(res: Response): Promise<AuthResponseBody> {
  try {
    const data: unknown = await res.json();
    if (typeof data !== "object" || data === null) return {};
    const record = data as Record<string, unknown>;
    return {
      token: typeof record.token === "string" ? record.token : undefined,
      mustChangePassword: record.mustChangePassword === true,
      code: typeof record.code === "string" ? record.code : undefined,
    };
  } catch {
    return {};
  }
}

export default function Login() {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const navigate = useNavigate();

  const { login } = useAuth();

  const reportFailure = (message: string) => {
    setError(message);
    toast.error(message);
  };

  useEffect(() => {
    if (sessionExpiry.consumeNotice()) {
      setError(sessionExpiry.message);
    }
    return sessionExpiry.subscribe(() => {
      if (sessionExpiry.consumeNotice()) {
        setError(sessionExpiry.message);
      }
    });
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      const res = await fetch(`${getBaseUrl()}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user, password }),
      });

      const data = await readAuthResponse(res);
      if (!res.ok) {
        reportFailure(mapLoginFailure({ flow: "login", status: res.status, code: data.code }));
        return;
      }

      if (!data.token) {
        reportFailure(mapLoginFailure({ flow: "login", status: 500 }));
        return;
      }

      if (data.mustChangePassword) {
        setMustChangePassword(true);
        localStorage.setItem("temp-token", data.token);
        return;
      }

      login(data.token);
      navigate("/");
    } catch {
      reportFailure(mapLoginFailure({ flow: "login", network: true }));
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      const res = await fetch(
        `${getBaseUrl()}/api/auth/change-password-first-login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("temp-token")}`,
          },
          body: JSON.stringify({ user, newPassword }),
        }
      );

      const data = await readAuthResponse(res);
      if (!res.ok) {
        reportFailure(
          mapLoginFailure({ flow: "change-password", status: res.status, code: data.code }),
        );
        return;
      }

      alert("Senha alterada com sucesso! Faça login novamente.");
      localStorage.removeItem("temp-token");
      setMustChangePassword(false);
      setPassword("");
      setNewPassword("");
    } catch {
      reportFailure(mapLoginFailure({ flow: "change-password", network: true }));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted">
      <Toaster richColors position="top-center" />
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">
            {mustChangePassword ? "Altere sua Senha" : "Login"}
          </CardTitle>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={mustChangePassword ? handleChangePassword : handleLogin}
            className="space-y-4"
          >
            <Input
              type="text"
              placeholder="Usuário"
              value={user}
              onChange={(e) => setUser(e.target.value)}
              disabled={mustChangePassword}
            />

            <Input
              type="password"
              placeholder={mustChangePassword ? "Nova senha" : "Senha"}
              value={mustChangePassword ? newPassword : password}
              onChange={(e) =>
                mustChangePassword
                  ? setNewPassword(e.target.value)
                  : setPassword(e.target.value)
              }
            />

            {error && (
              <p className="text-sm text-destructive" role="alert">{error}</p>
            )}

            <Button type="submit" className="w-full">
              {mustChangePassword ? "Salvar Senha" : "Entrar"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
