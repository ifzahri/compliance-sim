import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { client } from '../../gateway/client';
import { download } from '../../shared/download';
import { Markdown } from '../../shared/Markdown';
import { Card, Loading, Page, Tabs } from '../../shared/ui';

export function ReportPage() {
  const { data, error } = useQuery({ queryKey: ['report'], queryFn: client.report });
  const [view, setView] = useState<'preview' | 'source'>('preview');
  if (!data) return <Loading error={error} />;
  return (
    <Page
      title="Evidence report"

      actions={
        <button
          className="btn-primary"
          onClick={() => download('evidence-report.md', 'text/markdown', data)}
        >
          <Download className="size-4" aria-hidden />
          Download Markdown
        </button>
      }
    >
      <Tabs
        value={view}
        onChange={setView}
        options={[
          ['preview', 'Preview'],
          ['source', 'Markdown'],
        ]}
      >
        <Card>
          {view === 'preview' ? (
            <Markdown source={data} />
          ) : (
            <pre className="overflow-x-auto text-xs whitespace-pre-wrap">{data}</pre>
          )}
        </Card>
      </Tabs>
    </Page>
  );
}
