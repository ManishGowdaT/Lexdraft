/** Template-neutral persisted ordering for preview clause operations. */
export interface PreviewClauseLayout<TInserted extends { id: string; text: string }> {
  order: string[];
  inserted: TInserted[];
  deleted: string[];
}
