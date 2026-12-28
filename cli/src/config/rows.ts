import { z } from 'zod';

const identifier = z.string().regex(/^[A-Za-z0-9_-]+$/);
export const RowsSchema = z.array(z.object({
  id: identifier,
  values: z.record(z.string(), z.string()),
})).min(1);

type Template = {
  id?: string;
  name?: string;
  rows?: z.infer<typeof RowsSchema>;
  steps?: { action: string; value?: string; assertion?: { value?: string } }[];
  assertions?: { value?: string }[];
};

// Compile before selection so each row can be selected by its stable ID.
// Validate again here because run and flows also accept raw JSON.
export function expandRows(flows: Template[]): Template[] {
  if (!flows.some(flow => flow.rows !== undefined)) return flows;
  const reserved = new Set(flows.flatMap(f => [f.id, f.name]));
  return flows.flatMap(({ rows, ...flow }) => {
    if (rows === undefined) return [flow];
    if (!identifier.safeParse(flow.id).success) throw Error('Row templates require an alphanumeric flow ID (dash and underscore allowed)');
    const parsed = RowsSchema.safeParse(rows);
    if (!parsed.success) throw Error('Invalid rows for ' + flow.id + ': provide named rows with string values');
    return parsed.data.map(row => {
      const id = flow.id + ':' + row.id;
      if (reserved.has(id)) throw Error('Duplicate row or flow identifier: ' + id);
      reserved.add(id);
      function substitute<T extends { value?: string }>(item: T): T {
        if (!item.value?.includes('{{row.')) return item;
        const value = item.value.replace(/\{\{row\.([\w-]+)\}\}/g, (_, key: string) => {
          if (!Object.prototype.hasOwnProperty.call(row.values, key)) throw Error(id + ': missing row field ' + key);
          return row.values[key];
        });
        // Row data must never synthesize an environment lookup in the later pass.
        if (value.includes('{{row.') || value.includes('${')) throw Error(id + ': invalid or nested row expression');
        return { ...item, value };
      }
      return {
        ...flow, id, name: id,
        steps: flow.steps?.map(step => {
          if (step.action !== 'type' && step.action !== 'select_option' && step.value?.includes('{{row.')) {
            throw Error(id + ': row inputs require type or select_option');
          }
          if (step.assertion) return { ...step, assertion: substitute(step.assertion) };
          return substitute(step);
        }),
        assertions: flow.assertions?.map(substitute),
      };
    });
  });
}
