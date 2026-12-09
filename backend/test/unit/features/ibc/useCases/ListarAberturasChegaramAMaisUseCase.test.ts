import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { AppError } from "../../../../../src/utils/AppError";
import {
  CandidatoAberturaEmpresa,
  ListarAberturasChegaramAMaisUseCase,
} from "../../../../../src/features/ibc/useCases/ListarAberturasChegaramAMais.use-case";

function candidato(overrides: Partial<CandidatoAberturaEmpresa> = {}): CandidatoAberturaEmpresa {
  return {
    ibcId: "ibc-10",
    identificador: "HM10",
    custodia: "CLIENTE",
    motivoBaixa: null,
    alocacaoAbertaId: "aloc-10",
    codCli: "CLI-42",
    cliente: "Química Norte",
    numPed: "9001",
    ...overrides,
  };
}

describe("ListarAberturasChegaramAMaisUseCase", () => {
  it("lista aberturas em aberto de qualquer cliente e filtra pelo código", async () => {
    const useCase = new ListarAberturasChegaramAMaisUseCase({
      async listar() {
        return [
          candidato(),
          candidato({
            ibcId: "ibc-12",
            identificador: "HM12",
            alocacaoAbertaId: "aloc-12",
            codCli: "CLI-99",
            cliente: "Química Sul",
            numPed: "700",
          }),
          candidato({
            ibcId: "ibc-venda",
            identificador: "HM99",
            motivoBaixa: "VENDA",
            alocacaoAbertaId: null,
            codCli: "CLI-42",
            cliente: "Química Norte",
          }),
          candidato({
            ibcId: "ibc-patio",
            identificador: "HM01",
            custodia: "PATIO",
            alocacaoAbertaId: null,
            codCli: null,
            cliente: null,
            numPed: null,
          }),
        ];
      },
    });

    const todas = await useCase.execute({ actorRole: Role.ALMOX, busca: "" });
    assert.deepEqual(todas.aberturas.map((item) => item.ibcId), ["ibc-10", "ibc-12"]);
    assert.deepEqual(todas.aberturas[0], {
      ibcId: "ibc-10",
      identificador: "HM10",
      codCli: "CLI-42",
      cliente: "Química Norte",
      numPed: "9001",
    });
    assert.equal(todas.aberturas[1]?.codCli, "CLI-99");

    const filtrada = await useCase.execute({ actorRole: Role.ADMIN, busca: "hm12" });
    assert.deepEqual(filtrada.aberturas.map((item) => item.identificador), ["HM12"]);
  });

  it("recusa quem não opera a entrada", async () => {
    const useCase = new ListarAberturasChegaramAMaisUseCase({
      async listar() {
        return [candidato()];
      },
    });
    await assert.rejects(
      () => useCase.execute({ actorRole: Role.GERENTE_DPTO, busca: "HM" }),
      (error: unknown) => error instanceof AppError && error.code === "IBC_VIAGEM_FORBIDDEN" && error.statusCode === 403,
    );
  });
});
