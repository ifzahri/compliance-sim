import { Link } from 'react-router-dom';
import { useMeta } from '../../gateway/hooks';
import { Markdown } from '../../shared/Markdown';
import { Badge, Card, Loading, Note, Page } from '../../shared/ui';

export function OverviewPage() {
  const { data, error } = useMeta();
  if (!data) return <Loading error={error} />;
  const list = [
    ['iam', '/iam', 'Open access control'],
    ['policy', '/policies', 'Open policy guardrails'],
  ] as const;
  return (
    <Page title="Tickets" intro="You are the cloud security engineer at Nusantara Pay.">
      {!data.scf && (
        <Note tone="warn">
          SCF controls are not downloaded, so control mapping is off. Run{' '}
          <code>npm run sync:scf</code> and restart the API.
        </Note>
      )}
      <Card title="Start here">
        <p className="max-w-[65ch]">
          A hands-on Azure security sandbox with real built-in roles and policies. The company is
          fictional.
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
          <li>
            <Link className="btn-link" to="/iam?tab=people">
              See what an identity can reach
            </Link>
          </li>
          <li>
            <Link className="btn-link" to="/policies/network-no-management-ports">
              Edit and test a policy rule
            </Link>
          </li>
          <li>
            <Link className="btn-link" to="/frameworks">
              Browse CIS, NIST and ISO controls
            </Link>
          </li>
        </ul>
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {list.map(([key, to, action]) => (
          <Card
            key={key}
            title={data.tickets[key].split('\n')[0]!.replace(/^# /, '')}
            aside={
              <Badge tone={data.progress[key] ? 'good' : 'brand'}>
                {data.progress[key] ? 'Passed' : 'Open'}
              </Badge>
            }
          >
            <Markdown source={data.tickets[key].replace(/^# .*\n/, '')} />
            <Link className="btn-primary mt-5" to={to}>
              {action}
            </Link>
          </Card>
        ))}
      </div>
    </Page>
  );
}
