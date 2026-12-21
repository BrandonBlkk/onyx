import { ListChecks, Trash2 } from "lucide-react";
import { getMutedTextClass } from "./resumeStyles";

const ResumeSelectionBar = ({
  isDark,
  isSelecting,
  selectedCount,
  selectableCount,
  onStart,
  onToggleAll,
  onCancel,
  onMoveToTrash,
}) => {
  const buttonClass = `inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer select-none disabled:cursor-not-allowed disabled:opacity-50 ${
    isDark
      ? "border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:text-zinc-50"
      : "border-slate-200 text-slate-700 hover:border-slate-300 hover:text-slate-950"
  }`;

  if (!isSelecting) {
    return (
      <button type="button" onClick={onStart} className={buttonClass}>
        <ListChecks className="h-3.5 w-3.5" />
        Select
      </button>
    );
  }

  const allSelected = selectableCount > 0 && selectedCount === selectableCount;

  return (
    <div
      role="toolbar"
      aria-label="Bulk resume actions"
      className="flex flex-wrap items-center justify-end gap-2"
    >
      <span
        aria-live="polite"
        className={`text-xs ${getMutedTextClass(isDark)}`}
      >
        {selectedCount} selected
      </span>
      <button
        type="button"
        onClick={onToggleAll}
        disabled={!selectableCount}
        className={buttonClass}
      >
        {allSelected ? "Clear selection" : "Select all"}
      </button>
      <button type="button" onClick={onCancel} className={buttonClass}>
        Cancel
      </button>
      <button
        type="button"
        onClick={onMoveToTrash}
        disabled={!selectedCount}
        className={`${buttonClass} border-red-500/40! text-red-500! hover:border-red-500! hover:bg-red-500/10`}
      >
        <Trash2 className="h-3.5 w-3.5" />
        Move to trash
      </button>
    </div>
  );
};

export default ResumeSelectionBar;
