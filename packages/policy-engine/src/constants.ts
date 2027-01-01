import exceptions from './alias-exceptions.json';

export const MAX_LENGTH = 4_000;

/**
 * Aliases whose path does not follow the pattern, by lower-case name. Written by
 * `npm run export:aliases` from Azure's provider metadata.
 */
export const EXCEPTIONS = new Map(Object.entries(exceptions));

/** Arrays of child resources, whose own values sit under another `properties`. */
export const CHILD_ARRAYS = ['securityRules[*]', 'subnets[*]', 'ipConfigurations[*]'];

export const TOP_LEVEL = new Set(['id', 'name', 'type', 'location', 'kind', 'apiversion']);
