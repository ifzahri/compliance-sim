import type { ScfCatalog, ControlLink } from './interfaces';
import { SHARED } from './constants';

/** Microsoft writes AC-2(9); SCF writes AC-02(09). */
export function normaliseNist(id: string): string {
  const m = /^([A-Z]{2})-(\d+)(?:\((\d+)\))?$/.exec(id.trim().toUpperCase());
  if (!m) return id.trim().toUpperCase();
  const base = `${m[1]}-${m[2]!.padStart(2, '0')}`;
  return m[3] ? `${base}(${m[3].padStart(2, '0')})` : base;
}

/**
 * SCF controls sharing a published control with the input, strongest overlap first.
 * This is a transitive join, so a link is a candidate for review, not proof of equivalence.
 */
export function mapToScf(catalog: ScfCatalog, controls: Record<string, string[]>): ControlLink[] {
  const wanted = Object.entries(SHARED).flatMap(([source, target]) =>
    controls[source]?.length
      ? [{ source, target, ids: new Set(controls[source].map(normaliseNist)) }]
      : [],
  );
  return catalog.controls
    .map((c) => ({
      scfId: c.id,
      via: wanted.flatMap(({ source, target, ids }) =>
        (c.mappings[target] ?? [])
          .map(normaliseNist)
          .filter((id) => ids.has(id))
          .map((id) => `${source} ${id}`),
      ),
    }))
    .filter((l) => l.via.length > 0)
    .sort((a, b) => b.via.length - a.via.length || a.scfId.localeCompare(b.scfId));
}

export const nistToScf = (catalog: ScfCatalog, ids: string[]) =>
  mapToScf(catalog, { 'NIST 800-53 R5': ids });

export * from './interfaces';
export * from './constants';
