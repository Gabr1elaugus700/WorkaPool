import { Request, Response } from "express";
import { thrownMessage } from "../../../utils/thrownMessage";
import { itemChecklistService } from "../services/itemChecklistService";

export const itemChecklistController = {
  create: async (req: Request, res: Response) => {
    if(!req.body.descricao) {
      return res.status(400).json({ message: "Descrição do Item é obrigatória!" });
    }
    try {
      const item = req.body;
      const createdItem = await itemChecklistService.create(item);
      return res.status(201).json(createdItem);
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },
  
  findAll: async (_req: Request, res: Response) => {
    try {
      const ordens = await itemChecklistService.findAll();
      return res.json(ordens);
    } catch (error: unknown) {
      return res.status(500).json({ message: thrownMessage(error) });
    }
  },

  findById: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const ordem = await itemChecklistService.findById(id);
      return res.json(ordem);
    } catch (error: unknown) {
      return res.status(404).json({ message: thrownMessage(error) });
    }
  },

  update: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const ordem = await itemChecklistService.update(id, req.body);
      return res.json(ordem);
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },

  delete: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      await itemChecklistService.delete(id);
      return res.status(204).send();
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },
};
