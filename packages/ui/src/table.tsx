"use client";

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { useState } from "react";

export function DataTable<T>({
  data,
  columns,
  getRowId,
}: {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  getRowId: (row: T) => string;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnVisibility: hidden },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setHidden,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId,
  });

  return (
    <div>
      <div className="mb-2 hidden flex-wrap gap-3 text-xs md:flex">
        {table.getAllLeafColumns().map((column) => (
          <label key={column.id} className="inline-flex items-center gap-1 text-[var(--text-muted)]">
            <input
              type="checkbox"
              checked={column.getIsVisible()}
              onChange={column.getToggleVisibilityHandler()}
            />
            {column.id}
          </label>
        ))}
      </div>
      <div className="hidden overflow-auto md:block">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 bg-[var(--surface)]">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th key={header.id} className="border-b border-[var(--border)] px-3 py-2 text-left font-medium">
                    {header.isPlaceholder ? null : (
                      <button type="button" className="tabular" onClick={header.column.getToggleSortingHandler()}>
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getIsSorted() === "asc" ? " ↑" : null}
                        {header.column.getIsSorted() === "desc" ? " ↓" : null}
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-b border-[var(--border)]">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-3 py-2 tabular">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {table.getRowModel().rows.map((row) => (
          <article key={row.id} className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3">
            {row.getVisibleCells().map((cell) => (
              <div key={cell.id} className="flex justify-between gap-3 py-1 text-sm">
                <span className="text-[var(--text-muted)]">{cell.column.id}</span>
                <span className="tabular">{flexRender(cell.column.columnDef.cell, cell.getContext())}</span>
              </div>
            ))}
          </article>
        ))}
      </div>
    </div>
  );
}
