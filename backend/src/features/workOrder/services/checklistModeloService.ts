import { Prisma, PrismaClient } from "@prisma/client";
import { checklistModeloRepository } from "../repositories/checklistModeloRepository";
import { semMomentosDeChecklist } from "../utils/semMomentosDeChecklist";

const prisma = new PrismaClient();

export const checklistModeloService = {
    create: async (data: { nome: string; itens: string[]; departamento_id?: string }) => {
        const created = await checklistModeloRepository.create({
            nome: data.nome,
            departamento_id: data.departamento_id,
            itens: data.itens,
        });
        return semMomentosDeChecklist(created);
    },
    findAll: async () => {
        return semMomentosDeChecklist(await checklistModeloRepository.findAll());
    },

    findById: async (id: string) => {
        const modelo = await checklistModeloRepository.findById(id);
        return modelo == null ? modelo : semMomentosDeChecklist(modelo);
    },

    update: async (id: string, data: Prisma.ChecklistModeloUpdateInput) => {
        const updated = await checklistModeloRepository.update(
            id,
            semMomentosDeChecklist(data) as Prisma.ChecklistModeloUpdateInput,
        );
        return semMomentosDeChecklist(updated);
    },

    delete: async (id: string) => {
        return await checklistModeloRepository.delete(id);
    },
};