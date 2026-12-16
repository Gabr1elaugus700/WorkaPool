import { apiFetchJson } from "@/lib/apiFetch";
import type { MotivoPerda, UpdateMotivoPerdaInput } from "../types/motivoPerda.types";

type MotivoPerdaListResponse = {
  motivos: MotivoPerda[];
};

export const motivoPerdaService = {
  async list(): Promise<MotivoPerda[]> {
    const body = await apiFetchJson<MotivoPerdaListResponse>("/api/motivos-perda");
    return body.motivos;
  },

  async create(nome: string): Promise<MotivoPerda> {
    return apiFetchJson<MotivoPerda>("/api/motivos-perda", {
      method: "POST",
      body: JSON.stringify({ nome }),
    });
  },

  async update(id: string, input: UpdateMotivoPerdaInput): Promise<MotivoPerda> {
    return apiFetchJson<MotivoPerda>(`/api/motivos-perda/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  async remove(id: string): Promise<void> {
    await apiFetchJson<void>(`/api/motivos-perda/${id}`, {
      method: "DELETE",
    });
  },
};
