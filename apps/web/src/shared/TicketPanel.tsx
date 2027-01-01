import { useMeta } from '../gateway/hooks';
import { Markdown } from './Markdown';

/** The ticket, next to the work it asks for. */
export function TicketPanel({ ticket }: { ticket: 'iam' | 'policy' }) {
  const { data } = useMeta();
  if (!data) return null;
  const [title, ...body] = data.tickets[ticket].split('\n');
  return (
    <details className="card px-4 py-2">
      <summary className="py-1 font-medium">Ticket {title!.replace(/^# /, '')}</summary>
      <div className="border-t border-line pt-3 pb-2">
        <Markdown source={body.join('\n')} />
      </div>
    </details>
  );
}
