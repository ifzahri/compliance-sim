import { Box, Bot, User, Users, type LucideIcon } from 'lucide-react';
import { RESOURCES } from './constants';

/** A small neutral tile that tells kinds of things apart at a glance. The text beside it names them. */
export const IconTile = ({ icon: Icon }: { icon: LucideIcon }) => (
  <span className="-my-1 grid size-7 shrink-0 place-items-center rounded-md bg-neutral text-muted">
    <Icon className="size-4" aria-hidden />
  </span>
);
export const resourceIcon = (type: string) =>
  RESOURCES.find(([pattern]) => pattern.test(type))?.[1] ?? Box;

export const principalIcon = (type = '') =>
  /group/i.test(type) ? Users : /user|guest/i.test(type) ? User : Bot;
