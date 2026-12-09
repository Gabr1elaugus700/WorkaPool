import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useCancelarInspecaoEntrada } from "../hooks/useCancelarInspecaoEntrada";

export default function CancelarInspecaoEntradaButton({ codCar }: { codCar: number }) {
  const cancelar = useCancelarInspecaoEntrada();
  const [aberto, setAberto] = useState(false);
  const [passo, setPasso] = useState<1 | 2>(1);

  function aoAbrir(next: boolean) {
    setAberto(next);
    if (!next) setPasso(1);
  }

  return (
    <AlertDialog open={aberto} onOpenChange={aoAbrir}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Cancelar inspeção e entrada"
          disabled={cancelar.isPending}
          className="h-8 shrink-0 border-amber-700 bg-amber-500/10 px-2 text-xs text-amber-700 hover:bg-amber-700 hover:text-amber-50"
        >
          Cancelar inspeção e entrada
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        {passo === 1 ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancelar inspeção e entrada?</AlertDialogTitle>
              <AlertDialogDescription>
                A inspeção e a entrada deste fechamento serão desfeitas. A viagem continua fechada.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel type="button">Voltar</AlertDialogCancel>
              <Button type="button" onClick={() => setPasso(2)}>
                Continuar
              </Button>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmar de novo o cancelamento?</AlertDialogTitle>
              <AlertDialogDescription>
                Confirme outra vez para desfazer a inspeção e a entrada. A carga não volta para Em viagem.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel type="button" onClick={() => setPasso(1)}>Voltar</AlertDialogCancel>
              <Button
                type="button"
                disabled={cancelar.isPending}
                onClick={() => cancelar.mutate(codCar)}
              >
                Confirmar cancelamento
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
