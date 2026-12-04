import type { ReactNode } from "react";
import { Container } from "lucide-react";
import IbcPageHeader from "./IbcPageHeader";

type Props = {
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
};

export default function GestaoIbcHeader({ primaryAction, secondaryActions }: Props) {
  return (
    <IbcPageHeader
      title="Gestão de IBC"
      icon={<Container className="h-7 w-7 text-primary" aria-hidden />}
      primaryAction={primaryAction}
      secondaryActions={secondaryActions}
    />
  );
}
