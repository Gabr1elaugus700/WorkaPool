import axios, { type InternalAxiosRequestConfig } from 'axios';
import { isSessionExpiryUnauthorized } from '@/auth/isSessionExpiryUnauthorized';
import { sessionExpiry } from '@/auth/sessionExpiry';

// Função para obter a URL base dinamicamente
export const getBaseUrl = (): string => {
  // Build de produção (Docker/nginx): sempre mesma origem.
  // /api e /uploads são proxied pelo nginx → backend na rede Docker.
  // Serve LAN (IP:5173) e externo (no-ip:5173) sem CORS nem porta da API aberta.
  if (import.meta.env?.PROD) {
    return "";
  }
  return import.meta.env?.VITE_API_BASE_URL || "http://192.168.0.32:3030";
};

// Usar variável de ambiente com fallback
const baseURL = getBaseUrl();
const viteEnv = import.meta.env ?? {};

export const apiBase = axios.create({
  baseURL,
  timeout: Number(viteEnv.VITE_API_TIMEOUT) || 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Debug para verificar a URL
console.log('🌐 API Base URL:', baseURL);

// Interceptor para logs (apenas em desenvolvimento)
if (viteEnv.DEV) {
  apiBase.interceptors.request.use(
    (config) => {
      console.log('📤 Requisição:', config.method?.toUpperCase(), config.url);
      return config;
    },
    (error) => {
      console.error('❌ Erro na requisição:', error);
      return Promise.reject(error);
    }
  );

  apiBase.interceptors.response.use(
    (response) => {
      console.log('📥 Resposta:', response.status, response.config.url);
      return response;
    },
    (error: unknown) => {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      const url = axios.isAxiosError(error) ? error.config?.url : undefined;
      console.error('❌ Erro na resposta:', status, url);
      return Promise.reject(error);
    }
  );
}

function readAuthorizationHeader(
  headers: InternalAxiosRequestConfig['headers'] | undefined,
): string | null {
  if (!headers) return null;
  const fromGet = typeof headers.get === 'function' ? headers.get('Authorization') : undefined;
  const raw = fromGet ?? headers.Authorization;
  if (typeof raw === 'string' && raw.trim()) return raw;
  if (Array.isArray(raw) && typeof raw[0] === 'string' && raw[0].trim()) return raw[0];
  return null;
}

function resolveRequestUrl(config: InternalAxiosRequestConfig | undefined): string {
  if (!config) return '';
  const url = config.url ?? '';
  if (/^https?:\/\//i.test(url)) return url;
  const base = config.baseURL ?? '';
  if (!base) return url;
  return `${base.replace(/\/$/, '')}/${url.replace(/^\//, '')}`;
}

// 401 de chamada autenticada encerra a sessão em qualquer ambiente (não só no DEV).
apiBase.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response) {
      const authorization = readAuthorizationHeader(error.config?.headers);
      if (
        isSessionExpiryUnauthorized({
          status: error.response.status,
          url: resolveRequestUrl(error.config),
          sentAuthorization: authorization !== null,
        })
      ) {
        sessionExpiry.expireIfCurrent(authorization);
      }
    }
    return Promise.reject(error);
  },
);

// Exportar também como default para compatibilidade
export default apiBase;
  