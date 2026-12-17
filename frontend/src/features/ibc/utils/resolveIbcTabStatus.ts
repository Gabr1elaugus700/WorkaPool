import type { IbcStatusContentProps } from "../components/IbcStatusContent";
import { toError } from "./toError";

type EmptyCopy = { title: string; nextStep: string };

type Input =
  | {
      isLoading: boolean;
      error: unknown;
      loadingLabel: string;
      isEmpty: false;
      empty?: EmptyCopy;
    }
  | {
      isLoading: boolean;
      error: unknown;
      loadingLabel: string;
      isEmpty: boolean;
      empty: EmptyCopy;
    };

export function resolveIbcTabStatus({
  isLoading,
  error,
  isEmpty,
  loadingLabel,
  empty,
}: Input): IbcStatusContentProps | null {
  if (isLoading) return { status: "loading", loadingLabel };
  if (error) return { status: "error", error: toError(error) };
  if (isEmpty && empty) return { status: "empty", title: empty.title, nextStep: empty.nextStep };
  return null;
}
