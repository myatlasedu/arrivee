"use client";

import { useDebounce } from "@/hooks/use-debounce";
import { useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef, type RowSelectionState } from "@tanstack/react-table";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Cancel01Icon, Delete02Icon, MoreVerticalIcon, PencilEdit02Icon, Refresh01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { Avatar } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ApiError, Paged, PageQuery } from "@/lib/http";
import { cn } from "@/lib/utils";

/*
 * Every list under Your school, laid out like Keyed's Admissions v2 Leads page: a title, then one card with the
 * filter bar (search, filters, the add button), the table and the pager. TanStack Table on shadcn's Table, fed by
 * React Query: search, filters and pages go to the server, typing waits a moment before it asks, and the last
 * page stays on screen while the next loads. A row opens its drawer; ticked rows can be deleted together.
 */

export const PAGE_SIZE = 25;

export type Column<T> = {
  key: string;
  label: string;
  cell: (row: T) => React.ReactNode;
  /** Right-aligned figures */
  num?: boolean;
  /** Hidden below this width, to keep the table readable on a phone */
  hideBelow?: "sm" | "md" | "lg";
};

export type RowAction<T> = { label: (row: T) => string; icon: IconSvgElement; onClick: (row: T) => void; destructive?: boolean };

const HIDE = { sm: "max-sm:hidden", md: "max-md:hidden", lg: "max-lg:hidden" };

/** A soft status chip: a tint with the colour's own text */
const TONES = {
  neutral: "bg-secondary text-muted-foreground",
  success: "bg-success-soft text-success",
  warn: "bg-warn-soft text-warn",
  error: "bg-error-soft text-error",
  accent: "bg-accent-soft text-accent",
};
export function Chip({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={cn("inline-flex h-6 shrink-0 items-center rounded-pill px-2.5 text-caption font-semibold whitespace-nowrap", TONES[tone])}>{children}</span>;
}

/** The first cell: a picture, initials or an icon, the name in bold, and a muted line under it */
export function Who({ name, sub, src, icon }: { name: string; sub?: React.ReactNode; src?: string; icon?: IconSvgElement }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      {icon ? (
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
          <HugeiconsIcon icon={icon} className="size-5" />
        </span>
      ) : (
        <Avatar name={name} src={src} />
      )}
      <Two top={name} sub={sub} />
    </span>
  );
}

/** A bold line with a muted one under it */
export function Two({ top, sub }: { top: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate font-semibold text-foreground">{top}</span>
      {sub && <span className="truncate text-caption font-normal text-muted-foreground">{sub}</span>}
    </span>
  );
}

/** "Showing 1 to 25 of 307", then Previous, up to five page numbers and Next. Hidden when everything fits on one page. */
export function Pager({ total, page, onPage }: { total: number; page: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (total <= PAGE_SIZE && page === 1) return null;
  const from = total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(total, page * PAGE_SIZE);
  const last = Math.min(pages, Math.max(1, page - 2) + 4);
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => Math.max(1, last - 4) + i).filter((p) => p <= pages);
  const fmt = (n: number) => n.toLocaleString("en-IN");

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 pt-4 text-small text-muted-foreground">
      <span className="tabular-nums">Showing {fmt(from)} to {fmt(to)} of {fmt(total)}</span>
      <span className="flex items-center gap-1">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        {nums.map((p) => (
          <Button key={p} variant={p === page ? "default" : "outline"} size="icon-sm" className="tabular-nums" aria-current={p === page ? "page" : undefined} onClick={() => onPage(p)}>{p}</Button>
        ))}
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </span>
    </nav>
  );
}

/** The table's rows while the first page loads, in the shape of the real ones */
function SkeletonRows({ cols }: { cols: number }) {
  return Array.from({ length: 6 }, (_, i) => (
    <TableRow key={i} aria-hidden className="hover:bg-transparent">
      <TableCell className="py-3">
        <span className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-full" />
          <span className="flex flex-1 flex-col gap-2"><Skeleton className={cn("h-3", ["w-36", "w-28", "w-40"][i % 3])} /><Skeleton className="h-2.5 w-20" /></span>
        </span>
      </TableCell>
      {Array.from({ length: cols - 1 }, (_, j) => <TableCell key={j}><Skeleton className={cn("h-3", ["w-20", "w-16", "w-24"][(i + j) % 3])} /></TableCell>)}
    </TableRow>
  ));
}

/**
 * One searchable, filterable, paged list. `queryKey` names the list (the service's key, so a save there reloads it);
 * `filters` go to the server with the search. A row opens its drawer (`onOpen`); `actions` add items to the row's
 * menu after Edit; `onDeleteRows` lets ticked rows be deleted together, after a confirm.
 */
export function DataTable<T>({
  title, sub, add, toolbar, before, queryKey, version, fetchPage, filters, columns, rowKey, onOpen, isOpen, actions, onDeleteRows, bulk, noun, search, empty,
}: {
  title: string;
  sub: string;
  /** The page's one primary action, at the right of the filter bar */
  add?: { label: string; icon: IconSvgElement; onClick: () => void; busy?: string; disabled?: string };
  /** Filters, after the search box */
  toolbar?: React.ReactNode;
  /** Shown between the title and the card, such as warnings */
  before?: React.ReactNode;
  queryKey: readonly unknown[];
  /** Pages still on the old store: changes when something saved there, so the list asks again */
  version?: string;
  fetchPage: (q: PageQuery) => Promise<Paged<T>>;
  filters?: Record<string, string>;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onOpen: (row: T) => void;
  isOpen?: (row: T) => boolean;
  actions?: RowAction<T>[];
  onDeleteRows?: (rows: T[]) => Promise<void>;
  /** Another thing to do with the ticked rows, before Delete */
  bulk?: { label: string; icon: IconSvgElement; onClick: (rows: T[]) => void };
  /** "campus" / "campuses", for the count and the empty text */
  noun: [string, string];
  search: string;
  empty: { icon: IconSvgElement; title: string; body: string };
}) {
  // TanStack Table keeps its own state, which the React Compiler can't memoise
  "use no memo";
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<RowSelectionState>({});
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const q = useDebounce(text.trim());
  // Empty filters aren't sent
  const sent = Object.fromEntries(Object.entries(filters ?? {}).filter(([, v]) => v));
  const filterKey = JSON.stringify(sent);
  // A new search or filter starts again at page 1, with nothing ticked
  const [lastAsk, setLastAsk] = useState(q + filterKey);
  if (lastAsk !== q + filterKey) {
    setLastAsk(q + filterKey);
    setPage(1);
    setPicked({});
  }

  const list = useQuery({
    queryKey: [...queryKey, version, filterKey, q, page],
    queryFn: () => fetchPage({ page, pageSize: PAGE_SIZE, q, filters: sent }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
  const data = list.data;
  const error = list.error as ApiError | null;
  const narrowed = !!q || filterKey !== "{}";
  // A page emptied by a delete goes back one
  if (data && !list.isPlaceholderData && !data.results.length && page > 1) setPage(page - 1);

  const defs = useMemo<ColumnDef<T>[]>(() => [
    ...(onDeleteRows ? [{
      id: "pick",
      header: ({ table }) => (
        <Checkbox aria-label="Tick every row on this page" checked={table.getIsAllPageRowsSelected()} indeterminate={table.getIsSomePageRowsSelected()}
          onCheckedChange={(on) => table.toggleAllPageRowsSelected(!!on)} />
      ),
      cell: ({ row }) => <Checkbox aria-label="Tick this row" checked={row.getIsSelected()} onCheckedChange={(on) => row.toggleSelected(!!on)} />,
    } satisfies ColumnDef<T>] : []),
    ...columns.map((c): ColumnDef<T> => ({ id: c.key, header: c.label, cell: ({ row }) => c.cell(row.original) })),
    {
      id: "menu",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="Actions" />}>
            <HugeiconsIcon icon={MoreVerticalIcon} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => onOpen(row.original)}><HugeiconsIcon icon={PencilEdit02Icon} /> Edit</DropdownMenuItem>
              {actions?.filter((a) => !a.destructive).map((a, i) => (
                <DropdownMenuItem key={i} onClick={() => a.onClick(row.original)}><HugeiconsIcon icon={a.icon} /> {a.label(row.original)}</DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            {actions?.some((a) => a.destructive) && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  {actions.filter((a) => a.destructive).map((a, i) => (
                    <DropdownMenuItem key={i} variant="destructive" onClick={() => a.onClick(row.original)}><HugeiconsIcon icon={a.icon} /> {a.label(row.original)}</DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ], [columns, actions, onOpen, onDeleteRows]);

  const table = useReactTable({
    data: data?.results ?? [],
    columns: defs,
    getCoreRowModel: getCoreRowModel(),
    getRowId: rowKey,
    manualPagination: true,
    rowCount: data?.count ?? 0,
    state: { rowSelection: picked },
    onRowSelectionChange: setPicked,
    enableRowSelection: !!onDeleteRows,
  });
  const ticked = table.getSelectedRowModel().rows.map((r) => r.original);
  const meta = (id: string) => columns.find((c) => c.key === id);

  const deleteTicked = async () => {
    if (!onDeleteRows) return;
    setDeleting(true);
    setDeleteError(undefined);
    try {
      await onDeleteRows(ticked);
      setPicked({});
      setConfirming(false);
    } catch (e) {
      setDeleteError((e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 font-bold tracking-tight text-foreground">{title}</h1>
        <p className="max-w-prose text-small text-muted-foreground">{sub}</p>
      </header>

      {before}

      <Card className="gap-0 p-5">
        {/* The filter bar: search, filters, then the page's one action */}
        <div className="flex flex-wrap items-center gap-2 pb-4">
          <InputGroup className="w-80 max-w-full">
            <InputGroupAddon><HugeiconsIcon icon={Search01Icon} /></InputGroupAddon>
            <InputGroupInput type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={search} aria-label={search}
              className="[&::-webkit-search-cancel-button]:hidden" />
            {text && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" onClick={() => setText("")} aria-label="Clear search"><HugeiconsIcon icon={Cancel01Icon} /></InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          {toolbar}
          <span className="flex-1" />
          {data && (
            <span className="text-small text-muted-foreground tabular-nums" aria-live="polite">
              {data.count} {data.count === 1 ? noun[0] : noun[1]}
            </span>
          )}
          {add && (
            <Button onClick={add.onClick} disabled={!!add.busy || !!add.disabled}>
              <HugeiconsIcon icon={add.icon} data-icon="inline-start" /> {add.busy ?? add.label}
            </Button>
          )}
        </div>
        {add?.disabled && <p className="pb-3 text-small text-warn">{add.disabled}</p>}

        {ticked.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl bg-secondary px-4 py-2" role="status">
            <span className="text-small font-semibold text-foreground">{ticked.length} ticked</span>
            <Button variant="ghost" size="sm" onClick={() => setPicked({})}>Clear</Button>
            <span className="flex-1" />
            {bulk && <Button variant="outline" size="sm" onClick={() => bulk.onClick(ticked)}><HugeiconsIcon icon={bulk.icon} data-icon="inline-start" /> {bulk.label}</Button>}
            <Button variant="destructive" size="sm" onClick={() => setConfirming(true)}><HugeiconsIcon icon={Delete02Icon} data-icon="inline-start" /> Delete {ticked.length}</Button>
          </div>
        )}

        {error && !data ? (
          <Empty role="alert">
            <EmptyHeader>
              <EmptyTitle>The {noun[1]} didn&apos;t load</EmptyTitle>
              <EmptyDescription>{error.message}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={() => void list.refetch()}><HugeiconsIcon icon={Refresh01Icon} data-icon="inline-start" /> Try again</Button>
            </EmptyContent>
          </Empty>
        ) : (
          <div aria-busy={list.isFetching} className={cn("transition-opacity duration-150", list.isFetching && data && "opacity-60")}>
            <Table className="min-w-xl">
              <TableHeader>
                {table.getHeaderGroups().map((hg) => (
                  <TableRow key={hg.id} className="hover:bg-transparent">
                    {hg.headers.map((h) => (
                      <TableHead key={h.id}
                        className={cn("h-10 text-caption font-semibold tracking-wider text-muted-foreground uppercase",
                          (h.id === "pick" || h.id === "menu") && "w-12", meta(h.id)?.num && "text-right", meta(h.id)?.hideBelow && HIDE[meta(h.id)!.hideBelow!])}>
                        {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {!data ? (
                  <SkeletonRows cols={defs.length} />
                ) : table.getRowModel().rows.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id} data-state={row.getIsSelected() || isOpen?.(row.original) ? "selected" : undefined}
                      onClick={() => onOpen(row.original)} className="cursor-pointer">
                      {row.getVisibleCells().map((cell) => {
                        const m = meta(cell.column.id);
                        const control = cell.column.id === "pick" || cell.column.id === "menu";
                        return (
                          // The checkbox and the menu keep their clicks to themselves; the rest of the row opens the drawer
                          <TableCell key={cell.id} onClick={control ? (e) => e.stopPropagation() : undefined}
                            className={cn("py-3", m?.num && "text-right tabular-nums", m?.hideBelow && HIDE[m.hideBelow])}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))
                ) : (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={defs.length} className="whitespace-normal">
                      <Empty>
                        <EmptyHeader>
                          <EmptyMedia variant="icon"><HugeiconsIcon icon={empty.icon} /></EmptyMedia>
                          <EmptyTitle>{narrowed ? `No ${noun[1]} match these filters` : empty.title}</EmptyTitle>
                          <EmptyDescription>{narrowed ? "Try a shorter word, or clear the search and filters." : empty.body}</EmptyDescription>
                        </EmptyHeader>
                        {!narrowed && add && !add.disabled && (
                          <EmptyContent>
                            <Button variant="outline" onClick={add.onClick}><HugeiconsIcon icon={add.icon} data-icon="inline-start" /> {add.label}</Button>
                          </EmptyContent>
                        )}
                      </Empty>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}
        {data && <Pager total={data.count} page={page} onPage={(p) => { setPage(p); setPicked({}); }} />}
      </Card>

      <Dialog open={confirming} onOpenChange={(open) => { if (!open) { setConfirming(false); setDeleteError(undefined); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {ticked.length} {ticked.length === 1 ? noun[0] : noun[1]}?</DialogTitle>
            <DialogDescription>This can&apos;t be undone. Anything the server won&apos;t let go, such as a slot families have booked, stays and says why.</DialogDescription>
          </DialogHeader>
          {deleteError && <p role="alert" className="text-small text-destructive">{deleteError}</p>}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Keep them</DialogClose>
            <Button variant="destructive" disabled={deleting} onClick={() => void deleteTicked()}>
              <HugeiconsIcon icon={Delete02Icon} data-icon="inline-start" /> {deleting ? "Deleting…" : `Delete ${ticked.length}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
