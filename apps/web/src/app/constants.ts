import {
  Ticket,
  Server,
  KeyRound,
  ShieldCheck,
  ClipboardCheck,
  Library,
  FileText,
} from 'lucide-react';

export const NAV_GROUPS = [
  {
    name: 'Overview',
    items: [
      ['/', 'Tickets', Ticket],
      ['/resources', 'Resources', Server],
    ],
  },
  {
    name: 'Security',
    items: [
      ['/iam', 'Access control', KeyRound],
      ['/policies', 'Policy guardrails', ShieldCheck],
    ],
  },
  {
    name: 'Posture',
    items: [
      ['/compliance', 'Compliance', ClipboardCheck],
      ['/frameworks', 'Frameworks', Library],
      ['/report', 'Evidence report', FileText],
    ],
  },
] as const;
