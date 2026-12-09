import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { AppError } from "../../../../../src/utils/AppError";
import {
  ListVendasChegaramAMaisUseCase,
  VendaChegaramAMaisListaItem,
} from "../../../../../src/features/ibc/useCases/ListVendasChegaramAMais.use-case";

const vendas: VendaChegaramAMaisListaItem[] = [
  {
    ibcId: "ibc-norte",
    identificador: "HM-NORTE",
    cliente: "Cliente Norte",
    codRep: 4,
    numPed: "900",
  },
  {
    ibcId: "ibc-sul",
    identificador: "HM-SUL",
    cliente: "Cliente Sul",
    codRep: 12,
    numPed: "441",
  },
];

describe("ListVendasChegaramAMaisUseCase", () => {
  it("busca venda em qualquer cliente da empresa", async () => {
    let termoRecebido = "";
    const useCase = new ListVendasChegaramAMaisUseCase({
      async listVendasPorIdentificador(termo) {
        termoRecebido = termo;
        return vendas.filter((item) => item.identificador.toLowerCase().includes(termo.toLowerCase()));
      },
    });

    const achadas = await useCase.execute({ termo: " norte ", actorRole: Role.ALMOX });

    assert.equal(termoRecebido, "norte");
    assert.deepEqual(achadas, [vendas[0]]);
    assert.equal(achadas[0]?.codRep, 4);
    assert.equal(achadas[0]?.cliente, "Cliente Norte");
  });

  it("devolve lista vazia sem consultar quando o termo é vazio", async () => {
    let consultas = 0;
    const useCase = new ListVendasChegaramAMaisUseCase({
      async listVendasPorIdentificador() {
        consultas += 1;
        return vendas;
      },
    });

    const achadas = await useCase.execute({ termo: "   ", actorRole: Role.ADMIN });
    assert.deepEqual(achadas, []);
    assert.equal(consultas, 0);
  });

  it("recusa quem não opera a entrada", async () => {
    const useCase = new ListVendasChegaramAMaisUseCase({
      async listVendasPorIdentificador() {
        return vendas;
      },
    });
    await assert.rejects(
      () => useCase.execute({ termo: "HM", actorRole: Role.GERENTE_DPTO }),
      (error: unknown) => error instanceof AppError && error.code === "IBC_VIAGEM_FORBIDDEN" && error.statusCode === 403,
    );
  });
});
