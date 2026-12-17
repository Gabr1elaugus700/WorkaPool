import { domainEvents } from "../../events/domainEvents";
import type { EventBroker } from "../../events/eventBroker";
import { RabbitMqEventBroker } from "../../events/rabbitMqEventBroker";
import type { GerarAlertasPedidoAberturaInput } from "../useCases/GerarAlertasPedidoAbertura.use-case";

type GerarAlertas = {
  execute(input: GerarAlertasPedidoAberturaInput): Promise<unknown>;
};

export class AlertaPedidoAberturaConsumer {
  private readonly broker: EventBroker;
  private readonly gerarAlertas: GerarAlertas;
  private readonly queue: string;

  constructor(
    broker: EventBroker | undefined,
    gerarAlertas: GerarAlertas,
    queue = process.env.RABBITMQ_IBC_ALERTA_PEDIDO_ABERTURA_QUEUE ??
      "workapool.ibc.alerta-pedido-abertura",
  ) {
    this.broker = broker ?? new RabbitMqEventBroker();
    this.gerarAlertas = gerarAlertas;
    this.queue = queue;
  }

  async start(): Promise<void> {
    const routingKey = domainEvents.getRoutingKey(domainEvents.EVENT_TYPES.CARGA_FECHADA);
    await this.broker.consume(
      this.queue,
      async (raw) => {
        const event = domainEvents.cargoClosedEventSchema.parse(raw);
        await this.gerarAlertas.execute({
          eventId: event.eventId,
          cargaId: event.payload.cargaId,
          codCar: event.payload.codCar,
        });
      },
      routingKey,
    );
    console.log("Consumer de alerta de pedido com abertura conectado à fila carga.fechada");
  }

  async stop(): Promise<void> {
    await this.broker.close();
  }
}
