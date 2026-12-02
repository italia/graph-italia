// Who may delete an item (chart, map, KPI group, dashboard, data source) of
// the current project — the same rule the server enforces (canUserDeleteItem):
// its author or the project owner. Members of an organization the project is
// shared with can edit items but not delete what others created. Items with no
// known author (created before authors were recorded, or through an API key)
// can be deleted by the project owner only. Dashboard text blocks (charts of
// type "text") belong to their dashboard and are never listed on their own.

export type DeletableItem = { createdById?: string | null; chart?: string | null };

export function canDeleteItem(
  item: DeletableItem,
  { userId, projectOwnerId }: { userId?: string | null; projectOwnerId?: string | null },
): boolean {
  if (!userId) return false;
  if (item.chart === "text") return true;
  if (projectOwnerId && projectOwnerId === userId) return true;
  return !!item.createdById && item.createdById === userId;
}
