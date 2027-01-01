import { useMemo } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { Iam, PrincipalAccess } from '../../gateway/interfaces';
import { principalName, scopeName } from '../../shared/scopes';
import { COLUMN, ROW } from './constants';

/** Identity -> scope, and identity -> compute -> managed identity -> scope. */
export function AccessGraph({
  data,
  principalId,
  access,
}: {
  data: Iam;
  principalId: string;
  access: PrincipalAccess;
}) {
  const { nodes, edges } = useMemo(() => {
    const nodes = new Map<string, Node>();
    const edges: Edge[] = [];
    const rows: number[] = [];
    const node = (id: string, label: string, column: number, color: string) => {
      if (nodes.has(id)) return;
      const row = (rows[column] = (rows[column] ?? -1) + 1);
      nodes.set(id, {
        id,
        position: { x: column * COLUMN, y: row * ROW },
        data: { label },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        style: {
          width: 184,
          padding: '8px 10px',
          fontSize: 14,
          lineHeight: '18px',
          color: 'var(--color-ink)',
          borderColor: color,
          borderWidth: 1.5,
          borderRadius: 6,
        },
      });
    };
    const edge = (source: string, target: string, label: string, danger = false) =>
      edges.push({
        id: `${source}>${target}>${label}`,
        source,
        target,
        label,
        // Straight lines keep labels apart when many edges leave one identity.
        type: 'straight',
        labelStyle: { fontSize: 13, fill: 'var(--color-muted)' },
        labelBgPadding: [4, 2],
        zIndex: 1,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: {
          stroke: danger ? 'var(--color-bad-icon)' : 'var(--color-line-input)',
          // Dashed as well as red, so the takeover paths do not rely on colour.
          ...(danger ? { strokeDasharray: '6 4' } : {}),
        },
      });
    node(principalId, principalName(data, principalId), 0, 'var(--color-brand)');
    const depth = new Map([[principalId, 0]]);
    for (const hop of access.takeovers) {
      const at = depth.get(hop.from) ?? 0;
      depth.set(hop.to, at + 2);
      node(hop.resource, scopeName(data, hop.resource), at + 1, 'var(--color-warn-icon)');
      node(hop.to, principalName(data, hop.to), at + 2, 'var(--color-bad-icon)');
      edge(hop.from, hop.resource, hop.action.split('/').slice(-2)[0]!, true);
      edge(hop.resource, hop.to, 'runs as', true);
    }
    const grants = (from: string, list: PrincipalAccess['grants'], danger: boolean) => {
      for (const { assignment: a } of list) {
        const target = `${from}@${a.scope}`;
        node(
          target,
          scopeName(data, a.scope),
          (depth.get(from) ?? 0) + 1,
          'var(--color-line-input)',
        );
        edge(from, target, a.role, danger);
      }
    };
    grants(principalId, access.grants, false);
    for (const hop of access.takeovers) grants(hop.to, hop.grants, true);
    return { nodes: [...nodes.values()], edges };
  }, [data, principalId, access]);
  const legend = [
    ['Selected identity', 'border-brand'],
    ['Compute that can be taken over', 'border-warn-icon'],
    ['Identity reached that way', 'border-bad-icon'],
    ['Scope', 'border-line-input'],
  ] as const;
  return (
    <>
      <p className="border-t border-line px-4 py-3 text-muted md:hidden">
        The graph needs a wider screen. The same paths are listed below.
      </p>
      <div
        className="h-112 border-t border-line max-md:hidden"
        role="group"
        aria-label="Access graph. The same information is listed below."
      >
        <ReactFlow
          key={`${principalId}-${edges.length}`}
          nodes={nodes}
          edges={edges}
          fitView
          fitViewOptions={{ padding: '24px', maxZoom: 1 }}
          minZoom={0.2}
          nodesConnectable={false}
          nodesDraggable={false}
          // The wheel scrolls the page; the buttons zoom.
          zoomOnScroll={false}
          preventScrolling={false}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-xs text-muted max-md:hidden">
        {legend.map(([label, border]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={`size-3 rounded-xs border-2 ${border}`} aria-hidden />
            {label}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-bad-icon" aria-hidden />
          Takeover path
        </li>
      </ul>
    </>
  );
}
