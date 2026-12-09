import { Request, Response } from "express";
import { thrownMessage } from "../../../utils/thrownMessage";
import { vistoriaService } from "../services/vistoriaService";

export const vistoriaController = {
  create: async (req: Request, res: Response) => {
    try {
      const { departamento_id, data_vistoria, responsavel_id } = req.body;
      const createdItem = await vistoriaService.create({ departamento_id, data_vistoria, responsavel_id });
      return res.status(201).json(createdItem);
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },
  
  findAll: async (_req: Request, res: Response) => {
    try {
      const ordens = await vistoriaService.findAll();
      return res.json(ordens);
    } catch (error: unknown) {
      return res.status(500).json({ message: thrownMessage(error) });
    }
  },

  findById: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const ordem = await vistoriaService.findById(id);
      return res.json(ordem);
    } catch (error: unknown) {
      return res.status(404).json({ message: thrownMessage(error) });
    }
  },

  findByDepartamentoId: async (req: Request, res: Response) => {
    try {
      const departamento_id = String(req.params.departamento_id);
      const ordens = await vistoriaService.findByDepartamentoId(departamento_id);
      return res.json(ordens);
    } catch (error: unknown) {
      return res.status(500).json({ message: thrownMessage(error) });
    }
  },

  update: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const ordem = await vistoriaService.update(id, req.body);
      return res.json(ordem);
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },

  delete: async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      await vistoriaService.delete(id);
      return res.status(204).send();
    } catch (error: unknown) {
      return res.status(400).json({ message: thrownMessage(error) });
    }
  },
};
