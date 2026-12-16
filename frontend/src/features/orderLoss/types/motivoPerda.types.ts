export type MotivoPerda = {
  id: string;
  nome: string;
  ativo: boolean;
};

export type UpdateMotivoPerdaInput = {
  nome?: string;
  ativo?: boolean;
};
