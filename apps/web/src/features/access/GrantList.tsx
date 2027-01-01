import type { Grant } from '@sandbox/iam-engine';
import type { Iam } from '../../gateway/interfaces';
import { principalName, scopeName } from '../../shared/scopes';

export const GrantList = ({ data, grants }: { data: Iam; grants: Grant[] }) =>
  grants.length === 0 ? (
    <p className="text-muted">No role assignments.</p>
  ) : (
    <ul className="space-y-1.5">
      {grants.map(({ assignment: a, viaGroup }) => (
        <li key={a.id}>
          <strong>{a.role}</strong> on {scopeName(data, a.scope)}{' '}
          <span className="text-muted">
            ({a.id}
            {viaGroup ? `, through ${principalName(data, viaGroup)}` : ''})
          </span>
        </li>
      ))}
    </ul>
  );
