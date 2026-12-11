import assert from "node:assert/strict";
import { describe, it } from "node:test";
import express, { type Express } from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createMotivoPerdaRoutes } from "../../../../src/features/orderLoss/http/routes/motivoPerdaRoutes";
import type {
  MotivoPerda,
  MotivoPerdaRepository,
} from "../../../../src/features/orderLoss/repositories/MotivoPerdaRepository";

const JWT_SECRET = process.env.JWT_SECRET || "dev_secret";

function createToken(role: string, id = "user-test"): string {
  return jwt.sign({ id, role }, JWT_SECRET);
}

class InMemoryMotivoPerdaRepository implements MotivoPerdaRepository {
  private rows: MotivoPerda[] = [];
  private sequence = 0;

  seed(rows: MotivoPerda[]): void {
    this.rows = rows.map((row) => ({ ...row }));
  }

  async list(): Promise<MotivoPerda[]> {
    return this.rows.map((row) => ({ ...row }));
  }

  async findById(id: string): Promise<MotivoPerda | null> {
    const found = this.rows.find((row) => row.id === id);
    return found ? { ...found } : null;
  }

  async insert(input: { nome: string; ativo: boolean }): Promise<MotivoPerda> {
    this.sequence += 1;
    const created: MotivoPerda = {
      id: `motivo-${this.sequence}`,
      nome: input.nome,
      ativo: input.ativo,
    };
    this.rows.push(created);
    return { ...created };
  }

  async save(motivo: MotivoPerda): Promise<MotivoPerda> {
    const index = this.rows.findIndex((row) => row.id === motivo.id);
    if (index < 0) {
      throw new Error("motivo ausente no repositório de teste");
    }
    this.rows[index] = { ...motivo };
    return { ...motivo };
  }

  async remove(id: string): Promise<void> {
    this.rows = this.rows.filter((row) => row.id !== id);
  }
}

function createApp(repository: MotivoPerdaRepository): Express {
  const app = express();
  app.use(express.json());
  app.use("/api/motivos-perda", createMotivoPerdaRoutes(repository));
  return app;
}

function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

describe("Catálogo de Motivo de Perda", () => {
  it("responde 401 em listar, criar, editar e excluir sem autenticação", async () => {
    const app = createApp(new InMemoryMotivoPerdaRepository());

    const list = await request(app).get("/api/motivos-perda");
    const create = await request(app).post("/api/motivos-perda").send({ nome: "Prazo" });
    const update = await request(app)
      .patch("/api/motivos-perda/motivo-1")
      .send({ nome: "Prazo longo" });
    const remove = await request(app).delete("/api/motivos-perda/motivo-1");

    assert.equal(list.status, 401);
    assert.equal(create.status, 401);
    assert.equal(update.status, 401);
    assert.equal(remove.status, 401);
  });

  it("VENDAS, LOGISTICA e ALMOX recebem 403 ao criar, editar, ativar, desativar ou excluir", async () => {
    const repository = new InMemoryMotivoPerdaRepository();
    repository.seed([{ id: "motivo-frete", nome: "Frete", ativo: true }]);
    const app = createApp(repository);

    for (const role of ["VENDAS", "LOGISTICA", "ALMOX"] as const) {
      const headers = auth(createToken(role));

      const create = await request(app)
        .post("/api/motivos-perda")
        .set(headers)
        .send({ nome: "Prazo" });
      const rename = await request(app)
        .patch("/api/motivos-perda/motivo-frete")
        .set(headers)
        .send({ nome: "Frete especial" });
      const deactivate = await request(app)
        .patch("/api/motivos-perda/motivo-frete")
        .set(headers)
        .send({ ativo: false });
      const activate = await request(app)
        .patch("/api/motivos-perda/motivo-frete")
        .set(headers)
        .send({ ativo: true });
      const remove = await request(app)
        .delete("/api/motivos-perda/motivo-frete")
        .set(headers);

      assert.equal(create.status, 403, role);
      assert.equal(rename.status, 403, role);
      assert.equal(deactivate.status, 403, role);
      assert.equal(activate.status, 403, role);
      assert.equal(remove.status, 403, role);
    }

    const after = await request(app)
      .get("/api/motivos-perda")
      .set(auth(createToken("ADMIN")));
    assert.deepEqual(after.body, {
      motivos: [{ id: "motivo-frete", nome: "Frete", ativo: true }],
    });
  });

  it("ADMIN e GERENTE_DPTO cadastram um motivo com nome sem espaços nas pontas e ativo", async () => {
    for (const role of ["ADMIN", "GERENTE_DPTO"] as const) {
      const app = createApp(new InMemoryMotivoPerdaRepository());
      const response = await request(app)
        .post("/api/motivos-perda")
        .set(auth(createToken(role, `user-${role}`)))
        .send({ nome: "  Prazo  " });

      assert.equal(response.status, 201);
      assert.equal(typeof response.body.id, "string");
      assert.equal(response.body.nome, "Prazo");
      assert.equal(response.body.ativo, true);
      assert.equal(response.body.createdAt, undefined);
    }
  });

  it("recusa nome vazio ou só com espaços", async () => {
    const app = createApp(new InMemoryMotivoPerdaRepository());
    const headers = auth(createToken("ADMIN"));

    const empty = await request(app).post("/api/motivos-perda").set(headers).send({ nome: "" });
    const spaces = await request(app)
      .post("/api/motivos-perda")
      .set(headers)
      .send({ nome: "   " });
    const missing = await request(app).post("/api/motivos-perda").set(headers).send({});

    assert.equal(empty.status, 400);
    assert.equal(empty.body.error, "Informe o nome do motivo");
    assert.equal(spaces.status, 400);
    assert.equal(spaces.body.error, "Informe o nome do motivo");
    assert.equal(missing.status, 400);
    assert.equal(missing.body.error, "Informe o nome do motivo");
  });

  it("recusa nome repetido ignorando maiúsculas, inclusive quando o outro está inativo", async () => {
    const repository = new InMemoryMotivoPerdaRepository();
    repository.seed([{ id: "motivo-preco", nome: "Preço", ativo: false }]);
    const app = createApp(repository);

    const response = await request(app)
      .post("/api/motivos-perda")
      .set(auth(createToken("GERENTE_DPTO")))
      .send({ nome: "  preço  " });

    assert.equal(response.status, 409);
    assert.equal(response.body.error, "Já existe um motivo com esse nome");
    const list = await request(app).get("/api/motivos-perda").set(auth(createToken("ADMIN")));
    assert.deepEqual(list.body.motivos, [{ id: "motivo-preco", nome: "Preço", ativo: false }]);
  });

  it("ADMIN e GERENTE_DPTO veem ativos e inativos; os demais papéis autenticados veem só ativos", async () => {
    const repository = new InMemoryMotivoPerdaRepository();
    repository.seed([
      { id: "motivo-frete", nome: "Frete", ativo: true },
      { id: "motivo-prazo", nome: "Prazo", ativo: false },
    ]);
    const app = createApp(repository);
    const todos = [
      { id: "motivo-frete", nome: "Frete", ativo: true },
      { id: "motivo-prazo", nome: "Prazo", ativo: false },
    ];
    const ativos = [{ id: "motivo-frete", nome: "Frete", ativo: true }];

    for (const role of ["ADMIN", "GERENTE_DPTO"] as const) {
      const response = await request(app)
        .get("/api/motivos-perda")
        .set(auth(createToken(role)));
      assert.equal(response.status, 200);
      assert.deepEqual(response.body.motivos, todos);
    }

    for (const role of ["VENDAS", "LOGISTICA", "ALMOX", "USER", "MOTORISTA"] as const) {
      const response = await request(app)
        .get("/api/motivos-perda")
        .set(auth(createToken(role)));
      assert.equal(response.status, 200, role);
      assert.deepEqual(response.body.motivos, ativos);
    }
  });

  it("edita o nome e mantém o mesmo registro quando só muda a capitalização", async () => {
    const repository = new InMemoryMotivoPerdaRepository();
    repository.seed([
      { id: "motivo-preco", nome: "Preço", ativo: true },
      { id: "motivo-frete", nome: "Frete", ativo: true },
    ]);
    const app = createApp(repository);
    const headers = auth(createToken("ADMIN"));

    const renamed = await request(app)
      .patch("/api/motivos-perda/motivo-preco")
      .set(headers)
      .send({ nome: "  PREÇO  " });
    assert.equal(renamed.status, 200);
    assert.deepEqual(renamed.body, { id: "motivo-preco", nome: "PREÇO", ativo: true });

    const conflict = await request(app)
      .patch("/api/motivos-perda/motivo-preco")
      .set(headers)
      .send({ nome: "frete" });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.error, "Já existe um motivo com esse nome");

    const list = await request(app).get("/api/motivos-perda").set(headers);
    assert.deepEqual(list.body.motivos, [
      { id: "motivo-frete", nome: "Frete", ativo: true },
      { id: "motivo-preco", nome: "PREÇO", ativo: true },
    ]);
  });

  it("desativar tira o motivo da lista de ativos e ativar devolve o mesmo registro", async () => {
    const repository = new InMemoryMotivoPerdaRepository();
    const app = createApp(repository);
    const admin = auth(createToken("ADMIN"));
    const vendas = auth(createToken("VENDAS"));

    const created = await request(app)
      .post("/api/motivos-perda")
      .set(admin)
      .send({ nome: "Prazo" });
    assert.equal(created.status, 201);
    const id = created.body.id as string;

    const visible = await request(app).get("/api/motivos-perda").set(vendas);
    assert.deepEqual(visible.body.motivos, [{ id, nome: "Prazo", ativo: true }]);

    const deactivated = await request(app)
      .patch(`/api/motivos-perda/${id}`)
      .set(admin)
      .send({ ativo: false });
    assert.equal(deactivated.status, 200);
    assert.deepEqual(deactivated.body, { id, nome: "Prazo", ativo: false });

    const hidden = await request(app).get("/api/motivos-perda").set(vendas);
    assert.deepEqual(hidden.body.motivos, []);

    const managers = await request(app).get("/api/motivos-perda").set(admin);
    assert.deepEqual(managers.body.motivos, [{ id, nome: "Prazo", ativo: false }]);

    const activated = await request(app)
      .patch(`/api/motivos-perda/${id}`)
      .set(auth(createToken("GERENTE_DPTO")))
      .send({ ativo: true });
    assert.equal(activated.status, 200);
    assert.deepEqual(activated.body, { id, nome: "Prazo", ativo: true });

    const back = await request(app).get("/api/motivos-perda").set(vendas);
    assert.deepEqual(back.body.motivos, [{ id, nome: "Prazo", ativo: true }]);
  });

  it("exclui um motivo que nenhuma justificativa usa", async () => {
    const repository = new InMemoryMotivoPerdaRepository();
    repository.seed([
      { id: "motivo-frete", nome: "Frete", ativo: true },
      { id: "motivo-prazo", nome: "Prazo", ativo: true },
    ]);
    const app = createApp(repository);
    const headers = auth(createToken("ADMIN"));

    const removed = await request(app).delete("/api/motivos-perda/motivo-prazo").set(headers);
    assert.equal(removed.status, 204);
    assert.equal(removed.text, "");

    const list = await request(app).get("/api/motivos-perda").set(headers);
    assert.deepEqual(list.body.motivos, [{ id: "motivo-frete", nome: "Frete", ativo: true }]);
  });

  it("nasce ativo mesmo se o cadastro pedir inativo", async () => {
    const app = createApp(new InMemoryMotivoPerdaRepository());

    const response = await request(app)
      .post("/api/motivos-perda")
      .set(auth(createToken("ADMIN")))
      .send({ nome: "Prazo", ativo: false });

    assert.equal(response.status, 201);
    assert.equal(response.body.ativo, true);
  });
});
