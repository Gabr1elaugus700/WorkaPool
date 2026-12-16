import { PrismaMotivoPerdaRepository } from "../../repositories/PrismaMotivoPerdaRepository";
import { createMotivoPerdaRoutes } from "./motivoPerdaRoutes";

export function createMotivoPerdaRouter() {
  return createMotivoPerdaRoutes(new PrismaMotivoPerdaRepository());
}
