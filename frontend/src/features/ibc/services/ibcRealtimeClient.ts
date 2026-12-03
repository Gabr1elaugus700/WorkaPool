import type { QueryClient } from "@tanstack/react-query";
import type { IbcRealtimeNotification } from "../types/ibcExpedicao.types";

export const IBC_CARGAS_EXPEDICAO_QUERY_KEY = ["ibc", "cargas-expedicao"] as const;
export const IBC_CARGAS_EM_VIAGEM_QUERY_KEY = ["ibc", "cargas-em-viagem"] as const;
export const IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY = ["ibc", "cargas-aguardando-entrada"] as const;

const IBC_EXPEDICAO_LIST_QUERY_KEYS = [
  IBC_CARGAS_EXPEDICAO_QUERY_KEY,
  IBC_CARGAS_EM_VIAGEM_QUERY_KEY,
  IBC_CARGAS_AGUARDANDO_ENTRADA_QUERY_KEY,
] as const;
const DEFAULT_DEBOUNCE_MS = 250;
const DEFAULT_RECONNECT_DELAY_MS = 1000;

export type IbcRealtimeTimers = {
  setTimeout(callback: () => void, delayMs: number): ReturnType<typeof setTimeout>;
  clearTimeout(timer: ReturnType<typeof setTimeout>): void;
};

export type IbcRealtimeClientOptions = {
  openStream: (signal: AbortSignal) => Promise<Response>;
  onInvalidate: () => void;
  onReconnected: () => void;
  debounceMs?: number;
  reconnectDelayMs?: number;
  timers?: IbcRealtimeTimers;
};

const defaultTimers: IbcRealtimeTimers = {
  setTimeout: (callback, delayMs) => setTimeout(callback, delayMs),
  clearTimeout: (timer) => clearTimeout(timer),
};

function isIbcRealtimeNotification(
  value: unknown,
): value is IbcRealtimeNotification {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    record.event === "CARGA_FECHADA" &&
    typeof record.cargaId === "string" &&
    typeof record.codCar === "number"
  );
}

export function parseIbcSseBlock(block: string): IbcRealtimeNotification | null {
  const lines = block.split(/\r?\n/);
  const eventName = lines
    .find((line) => line.startsWith("event:"))
    ?.slice("event:".length)
    .trim();
  const data = lines
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice("data:".length).trim())
    .join("\n");

  if (eventName !== "CARGA_FECHADA" || !data) return null;

  try {
    const parsed: unknown = JSON.parse(data);
    return isIbcRealtimeNotification(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function consumeSse(
  response: Response,
  signal: AbortSignal,
  onEvent: (event: IbcRealtimeNotification) => void,
): Promise<void> {
  if (!response.body) {
    throw new Error("Stream SSE sem corpo");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (!signal.aborted) {
    const result = await reader.read();
    if (result.done) break;

    buffer += decoder.decode(result.value, { stream: true });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const event = parseIbcSseBlock(block);
      if (event) onEvent(event);
    }
  }
}

export function startIbcRealtimeClient(options: IbcRealtimeClientOptions): () => void {
  const timers = options.timers ?? defaultTimers;
  const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const reconnectDelayMs = options.reconnectDelayMs ?? DEFAULT_RECONNECT_DELAY_MS;
  const controller = new AbortController();
  let reconnecting = false;
  let refreshTimer: ReturnType<typeof setTimeout> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleRefresh = (): void => {
    if (refreshTimer) return;
    refreshTimer = timers.setTimeout(() => {
      refreshTimer = null;
      options.onInvalidate();
    }, debounceMs);
  };

  const waitBeforeReconnect = (): Promise<void> =>
    new Promise((resolve) => {
      reconnectTimer = timers.setTimeout(resolve, reconnectDelayMs);
    });

  const connect = async (): Promise<void> => {
    while (!controller.signal.aborted) {
      try {
        const response = await options.openStream(controller.signal);
        if (!response.ok) {
          throw new Error(`SSE indisponível: HTTP ${response.status}`);
        }

        if (reconnecting) {
          options.onReconnected();
        }
        reconnecting = true;
        await consumeSse(response, controller.signal, scheduleRefresh);
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        console.warn(
          "Conexão SSE IBC interrompida:",
          error instanceof Error ? error.message : error,
        );
      }

      if (!controller.signal.aborted) {
        await waitBeforeReconnect();
      }
    }
  };

  void connect();

  return () => {
    controller.abort();
    if (refreshTimer) timers.clearTimeout(refreshTimer);
    if (reconnectTimer) timers.clearTimeout(reconnectTimer);
  };
}

export function createIbcCargasQueryRefresher(queryClient: QueryClient): {
  invalidate: () => void;
  refetch: () => void;
} {
  return {
    invalidate: () => {
      for (const queryKey of IBC_EXPEDICAO_LIST_QUERY_KEYS) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
    refetch: () => {
      for (const queryKey of IBC_EXPEDICAO_LIST_QUERY_KEYS) {
        void queryClient.refetchQueries({ queryKey });
      }
    },
  };
}
