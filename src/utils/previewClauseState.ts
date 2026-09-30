import type { PreviewClauseLayout } from '../types/previewClauses';

export type PreviewClauseAction =
  | { type: 'insert-after'; clauseId: string; newId: string }
  | { type: 'delete'; clauseId: string }
  | { type: 'edit'; clauseId: string; text: string };

/** Immutable operations over stable clause IDs; numbering is intentionally absent. */
export function reducePreviewClauseLayout<TInserted extends { id: string; text: string }>(layout: PreviewClauseLayout<TInserted>, action: PreviewClauseAction): PreviewClauseLayout<TInserted> {
  if (action.type === 'insert-after') {
    if (layout.order.includes(action.newId)) return layout;
    const anchorIndex = layout.order.indexOf(action.clauseId);
    if (anchorIndex < 0) return layout;
    const order = [...layout.order];
    order.splice(anchorIndex + 1, 0, action.newId);
    return { ...layout, order, inserted: [...layout.inserted, { id: action.newId, text: '' } as TInserted] };
  }
  if (action.type === 'edit') {
    if (!layout.inserted.some(clause => clause.id === action.clauseId)) return layout;
    return { ...layout, inserted: layout.inserted.map(clause => clause.id === action.clauseId ? { ...clause, text: action.text } : clause) };
  }
  const inserted = layout.inserted.some(clause => clause.id === action.clauseId);
  return {
    ...layout,
    order: layout.order.filter(id => id !== action.clauseId),
    inserted: layout.inserted.filter(clause => clause.id !== action.clauseId),
    deleted: inserted ? layout.deleted : [...new Set([...layout.deleted, action.clauseId])],
  };
}
