import { Request, Response } from "express";
import { thrownMessage } from "../../../utils/thrownMessage";
import { checklistModeloService } from "../services/checklistModeloService";

export const checklistModeloController = {
  create: async (req: Request, res: Response) => {
    try {
      const { nome, departamento_id, itens } = req.body;
      const createdItem = await checklistModeloService.create({ nome, itens, ...(departamento_id && { departamento_id }) });
      return res.status(201).json(createdItem);
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },
  
  findAll: async (_req: Request, res: Response) => {
    try {
      const ordens = await checklistModeloService.findAll();
      return res.json(ordens);
    } catch (error: unknown) {
      return res.status(500).json({ message: thrownMessage(error) });
    }
  },

  findById: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const ordem = await checklistModeloService.findById(id);
      return res.json(ordem);
    } catch (error: unknown) {
      return res.status(404).json({ message: thrownMessage(error) });
    }
  },

  update: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const ordem = await checklistModeloService.update(id, req.body);
      return res.json(ordem);
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },

  delete: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      await checklistModeloService.delete(id);
      return res.status(204).send();
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },
};
