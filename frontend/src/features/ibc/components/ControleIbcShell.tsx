import type { ReactNode } from "react";
import { ClipboardList } from "lucide-react";
import { Navigate } from "react-router-dom";
import DefaultLayout from "@/layout/DefaultLayout";
import IbcAccessDeniedAlert from "./IbcAccessDeniedAlert";
import IbcPageHeader from "./IbcPageHeader";
import IbcStatusContent, { type IbcStatusContentProps } from "./IbcStatusContent";
import { controleIbcSections, type ControleIbcAccess } from "../utils/controleIbcSections";

type Props = {
  acesso: ControleIbcAccess;
  description: string;
  status: IbcStatusContentProps | null;
  children?: ReactNode;
  primaryAction?: ReactNode;
  requiredRoles?: readonly string[];
};

export default function ControleIbcShell({
  acesso,
  description,
  status,
  children,
  primaryAction,
  requiredRoles = controleIbcSections.roles,
}: Props) {
  if (acesso.status === "redirect") {
    return <Navigate to={acesso.to} replace />;
  }

  if (acesso.status === "denied") {
    return (
      <DefaultLayout>
        <IbcAccessDeniedAlert requiredRoles={requiredRoles} targetPhrase="o Controle IBC" />
      </DefaultLayout>
    );
  }

  return (
    <DefaultLayout>
      <IbcPageHeader
        title="Controle IBC"
        icon={<ClipboardList className="h-7 w-7 text-primary" aria-hidden />}
        primaryAction={primaryAction}
      />
      <p className="mb-4 max-w-prose text-sm text-muted-foreground">{description}</p>
      {status ? (
        <div className="rounded-lg border bg-card p-6 shadow-sm">
          <IbcStatusContent {...status} />
        </div>
      ) : (
        children
      )}
    </DefaultLayout>
  );
}
