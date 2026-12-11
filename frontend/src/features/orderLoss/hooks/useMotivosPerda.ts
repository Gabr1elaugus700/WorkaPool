import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motivoPerdaService } from "../services/motivoPerdaService";
import type { UpdateMotivoPerdaInput } from "../types/motivoPerda.types";

const motivosPerdaKey = ["motivos-perda"] as const;

export function useMotivosPerda() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: motivosPerdaKey,
    queryFn: () => motivoPerdaService.list(),
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: motivosPerdaKey });
  };

  const createMotivo = useMutation({
    mutationFn: (nome: string) => motivoPerdaService.create(nome),
    onSuccess: invalidate,
  });

  const updateMotivo = useMutation({
    mutationFn: (input: { id: string; changes: UpdateMotivoPerdaInput }) =>
      motivoPerdaService.update(input.id, input.changes),
    onSuccess: invalidate,
  });

  const removeMotivo = useMutation({
    mutationFn: (id: string) => motivoPerdaService.remove(id),
    onSuccess: invalidate,
  });

  return { query, createMotivo, updateMotivo, removeMotivo };
}
