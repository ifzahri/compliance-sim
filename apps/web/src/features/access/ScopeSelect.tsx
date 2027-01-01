import type { Iam } from '../../gateway/interfaces';
import { allScopes, scopeName } from '../../shared/scopes';

export const ScopeSelect = ({
  data,
  value,
  onChange,
}: {
  data: Iam;
  value: string;
  onChange: (v: string) => void;
}) => (
  <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
    {allScopes(data).map((s) => (
      <option key={s} value={s}>
        {scopeName(data, s)}
      </option>
    ))}
  </select>
);
