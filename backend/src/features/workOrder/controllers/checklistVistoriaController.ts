import { Request, Response } from "express";
import { thrownMessage } from "../../../utils/thrownMessage";
import { checklistVistoriaService } from "../services/checklistVistoriaService";

export const checklistVistoriaController = {
  create: async (req: Request, res: Response) => {
    try {
      const { vistoria_id, checklistModeloId, ordemServicoId, itens } = req.body;
      const createdItems = await checklistVistoriaService.create({ vistoria_id, checklistModeloId, ordemServicoId, itens });
      return res.status(201).json(createdItems);
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },
  
  findAll: async (_req: Request, res: Response) => {
    try {
      const ordens = await checklistVistoriaService.findAll();
      return res.json(ordens);
    } catch (error: unknown) {
      return res.status(500).json({ message: thrownMessage(error) });
    }
  },

  findById: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const ordem = await checklistVistoriaService.findById(id);
      return res.json(ordem);
    } catch (error: unknown) {
      return res.status(404).json({ message: thrownMessage(error) });
    }
  },

  update: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const ordem = await checklistVistoriaService.update(id, req.body);
      return res.json(ordem);
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },

  delete: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      await checklistVistoriaService.delete(id);
      return res.status(204).send();
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },
};
