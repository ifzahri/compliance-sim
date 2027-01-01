import { Fragment, useMemo } from 'react';
import { parseMarkdown } from './parseMarkdown';
import type { Block, Inline } from './interfaces';
import { HEADINGS } from './constants';

const Text = ({ parts }: { parts: Inline[] }) =>
  parts.map((part, i) => {
    if (typeof part === 'string') return <Fragment key={i}>{part}</Fragment>;
    const Tag = part.type;
    return <Tag key={i}>{part.text}</Tag>;
  });

function View({ block }: { block: Block }) {
  if (block.type === 'heading') {
    const [Tag, size] = HEADINGS[Math.min(block.level, HEADINGS.length) - 1]!;
    return (
      <Tag className={`font-bold ${size}`}>
        <Text parts={block.text} />
      </Tag>
    );
  }
  if (block.type === 'list') {
    const List = block.ordered ? 'ol' : 'ul';
    return (
      <List className={`space-y-1 pl-5 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
        {block.items.map((item, i) => (
          <li key={i} className="max-w-[75ch]">
            <Text parts={item} />
          </li>
        ))}
      </List>
    );
  }
  if (block.type === 'table')
    return (
      <div className="relative overflow-x-auto rounded-md border border-line">
        <table className="data-table">
          <thead>
            <tr>
              {block.head.map((cell, i) => (
                <th key={i}>
                  <Text parts={cell} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>
                    <Text parts={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  return (
    <p className="max-w-[75ch]">
      {block.lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          <Text parts={line} />
        </Fragment>
      ))}
    </p>
  );
}

export function Markdown({ source }: { source: string }) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return (
    <div className="space-y-3 break-words">
      {blocks.map((block, i) => (
        <View key={i} block={block} />
      ))}
    </div>
  );
}
