export function thrownMessage(error: unknown): unknown {
  return (error as { message: unknown }).message;
}
