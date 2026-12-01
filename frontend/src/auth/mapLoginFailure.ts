type AuthFailureFlow = "login" | "change-password";

type LoginFailureInput = {
  flow: AuthFailureFlow;
  network?: boolean;
  status?: number;
  code?: string;
};

const loginFailureCopy = {
  network: "Não foi possível conectar ao servidor.",
  invalidCredentials: "Usuário ou senha inválidos.",
  inactive: "Usuário inativo. Procure o administrador.",
  unavailable: "Serviço temporariamente indisponível.",
  loginInternal: "Não foi possível entrar. Tente novamente.",
  userNotFound: "Usuário não encontrado.",
  passwordAlreadyChanged: "Senha já foi alterada anteriormente.",
  changeInternal: "Não foi possível alterar a senha. Tente novamente.",
} as const;

export function mapLoginFailure(input: LoginFailureInput): string {
  if (input.network) return loginFailureCopy.network;

  if (input.code === "AUTH_SERVICE_UNAVAILABLE" || input.status === 503) {
    return loginFailureCopy.unavailable;
  }

  if (input.code === "AUTH_USER_INACTIVE" || (input.flow === "login" && input.status === 403)) {
    return loginFailureCopy.inactive;
  }

  if (
    input.code === "AUTH_INVALID_CREDENTIALS" ||
    (input.flow === "login" && input.status === 401)
  ) {
    return loginFailureCopy.invalidCredentials;
  }

  if (input.code === "AUTH_USER_NOT_FOUND") return loginFailureCopy.userNotFound;
  if (input.code === "AUTH_PASSWORD_ALREADY_CHANGED") {
    return loginFailureCopy.passwordAlreadyChanged;
  }

  if (input.flow === "change-password") return loginFailureCopy.changeInternal;
  return loginFailureCopy.loginInternal;
}
