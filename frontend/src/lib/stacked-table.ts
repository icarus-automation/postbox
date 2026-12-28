/**
 * Classes that turn each row of a table into a small list, its labels beside the values, where
 * the table's card is too narrow for columns. They work inside a `TableCard`, and each cell
 * names its column in `data-label`.
 */
export const STACKED = {
  table: 'stacked:block',
  header: 'stacked:hidden',
  body: 'stacked:block',
  row: 'stacked:relative stacked:grid stacked:gap-2 stacked:p-4',
  /** The cell that names the row, which needs no label. */
  name: 'stacked:max-w-none stacked:p-0',
  cell: 'stacked:grid stacked:max-w-none stacked:grid-cols-[6.5rem_minmax(0,1fr)] stacked:gap-3 stacked:p-0 stacked:before:text-muted-foreground stacked:before:content-[attr(data-label)]',
  /** The row's buttons, at the top corner beside its name. */
  actions: 'stacked:absolute stacked:top-2.5 stacked:right-2 stacked:p-0',
} as const
