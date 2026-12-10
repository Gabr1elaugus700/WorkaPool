import test from "node:test";
import assert from "node:assert/strict";
import { AppError } from "../../../../src/utils/AppError";
import { MotivoPerda } from "../../../../src/features/orderLoss/entities/MotivoPerda";
import { Order, OrderStatus } from "../../../../src/features/orderLoss/entities/Order";
import { LossReason } from "../../../../src/features/orderLoss/entities/LossReason";
import { OrderProduct } from "../../../../src/features/orderLoss/entities/OrderProduct";
import { IMotivoPerdaRepository } from "../../../../src/features/orderLoss/repositories/IMotivoPerdaRepository";
import {
  IOrdersRepository,
  LostOrderFromSapiens,
  OrderWithLossReason,
} from "../../../../src/features/orderLoss/repositories/IOrdersRepository";
import { PedidosSapiensFiltersDTO } from "../../../../src/features/pedidos";
import { CreateMotivoPerdaUseCase } from "../../../../src/features/orderLoss/useCases/CreateMotivoPerdaUseCase";
import { UpdateMotivoPerdaUseCase } from "../../../../src/features/orderLoss/useCases/UpdateMotivoPerdaUseCase";
import { DeleteMotivoPerdaUseCase } from "../../../../src/features/orderLoss/useCases/DeleteMotivoPerdaUseCase";
import { ListMotivosPerdaUseCase } from "../../../../src/features/orderLoss/useCases/ListMotivosPerdaUseCase";
import { AddLossReasonUseCase } from "../../../../src/features/orderLoss/useCases/AddLossReasonUseCase";
import {
  AddLossReasonSchema,
  CreateMotivoPerdaSchema,
} from "../../../../src/features/orderLoss/http/schemas/orderSchemas";

class MemoryMotivos implements IMotivoPerdaRepository {
  items: MotivoPerda[] = [];
  usos = new Map<string, number>();

  async list(somenteAtivos: boolean): Promise<MotivoPerda[]> {
    return this.items
      .filter((item) => (somenteAtivos ? item.ativo : true))
      .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
  }

  async findById(id: string): Promise<MotivoPerda | null> {
    return this.items.find((item) => item.id === id) ?? null;
  }

  async findByNome(nome: string): Promise<MotivoPerda | null> {
    const key = nome.trim().toLowerCase();
    return this.items.find((item) => item.nome.toLowerCase() === key) ?? null;
  }

  async countJustificativas(id: string): Promise<number> {
    return this.usos.get(id) ?? 0;
  }

  async nextOrdem(): Promise<number> {
    return this.items.reduce((max, item) => Math.max(max, item.ordem), 0) + 1;
  }

  async create(motivo: MotivoPerda): Promise<void> {
    this.items.push(motivo);
  }

  async update(motivo: MotivoPerda): Promise<void> {
    const index = this.items.findIndex((item) => item.id === motivo.id);
    this.items[index] = motivo;
  }

  async delete(id: string): Promise<void> {
    this.items = this.items.filter((item) => item.id !== id);
  }
}

class MemoryOrders implements IOrdersRepository {
  order: Order | null = null;
  lossReason: LossReason | null = null;

  async create(): Promise<void> {
    throw new Error("not used");
  }
  async update(order: Order): Promise<void> {
    this.order = order;
  }
  async delete(): Promise<void> {
    throw new Error("not used");
  }
  async findById(id: string): Promise<Order | null> {
    return this.order?.id === id ? this.order : null;
  }
  async findByOrderNumber(): Promise<Order | null> {
    return null;
  }
  async getAll(): Promise<Order[]> {
    return [];
  }
  async getAllWithLossReasons(): Promise<OrderWithLossReason[]> {
    return [];
  }
  async getLostOrdersFromSapiens(
    _filters?: PedidosSapiensFiltersDTO,
  ): Promise<LostOrderFromSapiens[]> {
    return [];
  }
  async addProduct(_product: OrderProduct): Promise<void> {
    throw new Error("not used");
  }
  async getProductsByOrderId(): Promise<OrderProduct[]> {
    return [];
  }
  async addLossReason(lossReason: LossReason): Promise<void> {
    this.lossReason = lossReason;
  }
  async getLossReasonByOrderId(): Promise<LossReason | null> {
    return this.lossReason;
  }
}

function appErrorCode(error: unknown): string {
  assert.ok(error instanceof AppError);
  return error.code;
}

test("cadastro de motivo de perda", async (t) => {
  await t.test("cria com a próxima ordem e recusa nome repetido", async () => {
    const motivos = new MemoryMotivos();
    motivos.items.push(new MotivoPerda({ id: "frete", nome: "Frete", ordem: 1 }));
    const useCase = new CreateMotivoPerdaUseCase(motivos);

    const created = await useCase.execute({ nome: "  Prazo  " });
    assert.equal(created.nome, "Prazo");
    assert.equal(created.ordem, 2);
    assert.equal(created.ativo, true);

    await assert.rejects(
      () => useCase.execute({ nome: "frete" }),
      (error: unknown) => appErrorCode(error) === "MOTIVO_PERDA_DUPLICADO",
    );
  });

  await t.test("edita nome, ordem e ativo", async () => {
    const motivos = new MemoryMotivos();
    motivos.items.push(new MotivoPerda({ id: "1", nome: "Frete", ordem: 1, ativo: true }));
    const useCase = new UpdateMotivoPerdaUseCase(motivos);

    const updated = await useCase.execute({ id: "1", nome: "Frete caro", ordem: 4, ativo: false });
    assert.equal(updated.nome, "Frete caro");
    assert.equal(updated.ordem, 4);
    assert.equal(updated.ativo, false);
  });

  await t.test("não exclui motivo já usado e exclui o que não tem justificativa", async () => {
    const motivos = new MemoryMotivos();
    motivos.items.push(new MotivoPerda({ id: "usado", nome: "Frete", ordem: 1 }));
    motivos.items.push(new MotivoPerda({ id: "livre", nome: "Prazo", ordem: 2 }));
    motivos.usos.set("usado", 3);
    const useCase = new DeleteMotivoPerdaUseCase(motivos);

    await assert.rejects(
      () => useCase.execute("usado"),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 409);
        assert.match(error.message, /Desative/);
        return true;
      },
    );
    assert.equal(motivos.items.length, 2);

    await useCase.execute("livre");
    assert.deepEqual(
      motivos.items.map((item) => item.id),
      ["usado"],
    );
  });

  await t.test("vendedor só recebe motivos ativos", async () => {
    const motivos = new MemoryMotivos();
    motivos.items.push(new MotivoPerda({ id: "1", nome: "Frete", ordem: 1, ativo: true }));
    motivos.items.push(new MotivoPerda({ id: "2", nome: "Antigo", ordem: 2, ativo: false }));
    const useCase = new ListMotivosPerdaUseCase(motivos);

    const seller = await useCase.execute({ isAdmin: false, somenteAtivos: false });
    assert.deepEqual(
      seller.map((item) => item.nome),
      ["Frete"],
    );

    const admin = await useCase.execute({ isAdmin: true, somenteAtivos: false });
    assert.equal(admin.length, 2);
  });
});

test("justificativa usa o cadastro", async (t) => {
  await t.test("grava motivoId de um motivo ativo", async () => {
    const motivos = new MemoryMotivos();
    motivos.items.push(new MotivoPerda({ id: "motivo-1", nome: "Preço", ordem: 2, ativo: true }));
    const orders = new MemoryOrders();
    orders.order = new Order({
      id: "11111111-1111-4111-8111-111111111111",
      orderNumber: 10,
      status: OrderStatus.NEGOTIATING,
      idUser: "user",
      codRep: "9",
    });
    const useCase = new AddLossReasonUseCase(orders, motivos);

    const saved = await useCase.execute({
      orderId: orders.order.id,
      motivoId: "motivo-1",
      description: "Cliente achou caro demais",
      submittedBy: "9",
    });

    assert.equal(saved.motivoId, "motivo-1");
    assert.equal(saved.nome, "Preço");
    assert.equal(orders.order.status, OrderStatus.LOST);
    assert.equal(orders.lossReason?.motivoId, "motivo-1");
  });

  await t.test("recusa motivo inativo", async () => {
    const motivos = new MemoryMotivos();
    motivos.items.push(new MotivoPerda({ id: "motivo-1", nome: "Frete", ordem: 1, ativo: false }));
    const orders = new MemoryOrders();
    orders.order = new Order({
      id: "11111111-1111-4111-8111-111111111111",
      orderNumber: 10,
      status: OrderStatus.NEGOTIATING,
      idUser: "user",
      codRep: "9",
    });
    const useCase = new AddLossReasonUseCase(orders, motivos);

    await assert.rejects(
      () =>
        useCase.execute({
          orderId: orders.order!.id,
          motivoId: "motivo-1",
          description: "Cliente achou caro demais",
          submittedBy: "9",
        }),
      (error: unknown) => appErrorCode(error) === "MOTIVO_PERDA_INATIVO",
    );
    assert.equal(orders.lossReason, null);
  });
});

test("schemas do cadastro e da justificativa", () => {
  assert.equal(
    CreateMotivoPerdaSchema.safeParse({ nome: "  Frete  ", ordem: 1 }).success,
    true,
  );
  assert.equal(CreateMotivoPerdaSchema.safeParse({ nome: "A" }).success, false);

  const parsed = AddLossReasonSchema.safeParse({
    orderId: "11111111-1111-4111-8111-111111111111",
    motivoId: "22222222-2222-4222-8222-222222222222",
    description: "  justificativa longa  ",
    submittedBy: "9",
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.description, "justificativa longa");
  }

  assert.equal(
    AddLossReasonSchema.safeParse({
      orderId: "11111111-1111-4111-8111-111111111111",
      code: "FREIGHT",
      description: "justificativa longa",
      submittedBy: "9",
    }).success,
    false,
  );
});
