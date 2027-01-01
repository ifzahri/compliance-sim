import type { Guardrail, Catalog } from './interfaces';

export function findGuardrail(catalog: Catalog, id: string): Guardrail | undefined {
  return catalog.guardrails.find((g) => g.id === id);
}
