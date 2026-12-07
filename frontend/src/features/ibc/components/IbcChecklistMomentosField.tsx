import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { IbcChecklistMomento } from "../types/ibcChecklist.types";
import {
  IBC_CHECKLIST_MOMENTO_ORDEM,
  ibcChecklistMomentoLabel,
  ordenarMomentosChecklist,
} from "../utils/ibcChecklist.utils";

type Props = {
  value: IbcChecklistMomento[];
  disabled?: boolean;
  onChange: (momentos: IbcChecklistMomento[]) => void;
};

export default function IbcChecklistMomentosField({ value, disabled, onChange }: Props) {
  const toggle = (momento: IbcChecklistMomento) => {
    const next = value.includes(momento)
      ? value.filter((atual) => atual !== momento)
      : [...value, momento];
    onChange(ordenarMomentosChecklist(next));
  };

  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-medium text-foreground">Executar em</legend>
      <p className="text-xs text-muted-foreground">Opcional. Sem seleção, o checklist é avulso.</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {IBC_CHECKLIST_MOMENTO_ORDEM.map((momento) => (
          <div key={momento} className="flex items-center gap-2">
            <Checkbox
              id={`ibc-checklist-momento-${momento}`}
              checked={value.includes(momento)}
              onCheckedChange={() => toggle(momento)}
              disabled={disabled}
            />
            <Label htmlFor={`ibc-checklist-momento-${momento}`} className="text-sm font-normal">
              {ibcChecklistMomentoLabel[momento]}
            </Label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
