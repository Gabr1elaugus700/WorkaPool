import type { ContainerPaletaDTO, SugestaoStageTrocaDTO } from "../types/ibcExpedicao.types";
import IbcContainerChip from "./IbcContainerChip";

type Props = {
  sugestoes: readonly SugestaoStageTrocaDTO[];
  temCliente: boolean;
  onSelecionar: (sugestao: SugestaoStageTrocaDTO) => void;
};

function containerDaSugestao(sugestao: SugestaoStageTrocaDTO): ContainerPaletaDTO {
  return {
    identificador: sugestao.identificador,
    alocacaoId: null,
    grupoCodigo: sugestao.grupoCodigo,
    corHex: sugestao.corHex,
    universal: sugestao.universal,
    homologado: sugestao.homologado,
  };
}

export default function StageTrocaSugestoes({ sugestoes, temCliente, onSelecionar }: Props) {
  if (sugestoes.length === 0) {
    if (!temCliente) return null;
    return <p className="text-sm text-muted-foreground">Nenhum container pendente deste cliente.</p>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {sugestoes.map((sugestao) => (
        <IbcContainerChip
          key={sugestao.identificador}
          estado="disponivel"
          container={containerDaSugestao(sugestao)}
          onSelect={() => onSelecionar(sugestao)}
        />
      ))}
    </div>
  );
}
