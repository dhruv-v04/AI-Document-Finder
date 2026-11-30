import React from "react";
import { BarChart3, LayoutGrid, List } from "lucide-react";
import { KIND_LABELS } from "../core/constants";
import type { FileKind, SortMode, ViewMode } from "../types/document";

interface FilterBarProps {
  kindFilter: "all" | FileKind;
  onKindChange: (kind: "all" | FileKind) => void;
  sortMode: SortMode;
  onSortChange: (sort: SortMode) => void;
  viewMode: ViewMode;
  onViewChange: (mode: ViewMode) => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  kindFilter,
  onKindChange,
  sortMode,
  onSortChange,
  viewMode,
  onViewChange,
}) => {
  return (
    <div className="df-toolbar">
      {(Object.keys(KIND_LABELS) as Array<keyof typeof KIND_LABELS>).map((kind) => (
        <button
          key={kind}
          type="button"
          className={`df-chip ${kindFilter === kind ? "active" : ""}`}
          onClick={() => onKindChange(kind)}
        >
          {KIND_LABELS[kind]}
        </button>
      ))}

      <div className="df-toolbar-right">
        <select
          className="df-select"
          value={sortMode}
          onChange={(e) => onSortChange(e.target.value as SortMode)}
          aria-label="Sort documents"
        >
          <option value="relevance">Best AI match</option>
          <option value="importance">Most important</option>
          <option value="expiry">Nearest expiry</option>
          <option value="newest">Newest modified</option>
          <option value="name">Name A–Z</option>
        </select>

        <div className="df-segmented" role="group" aria-label="View mode">
          <button
            type="button"
            className={viewMode === "list" ? "active" : ""}
            onClick={() => onViewChange("list")}
            title="List view"
          >
            <List size={15} />
          </button>
          <button
            type="button"
            className={viewMode === "grid" ? "active" : ""}
            onClick={() => onViewChange("grid")}
            title="Grid view"
          >
            <LayoutGrid size={15} />
          </button>
          <button
            type="button"
            className={viewMode === "analytics" ? "active" : ""}
            onClick={() => onViewChange("analytics")}
            title="Insights & Analytics"
          >
            <BarChart3 size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
