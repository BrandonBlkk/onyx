import { ArchiveRestore, RotateCcw, Trash, Trash2 } from "lucide-react";
import { HoverSwapIcon, ResumeActionMenu } from "./ResumeCardActions";
import ResumeThumbnail from "./ResumeThumbnail";
import {
  cardActionsRevealClass,
  getMutedTextClass,
  getPanelClass,
  getStatusBadgeClass,
} from "./resumeStyles";

const TrashResumeCard = ({
  item,
  isDark,
  pageSize,
  isBusy = false,
  onRestore,
  onDelete,
}) => {
  const menuItems = [
    {
      icon: <HoverSwapIcon Icon={ArchiveRestore} HoverIcon={RotateCcw} />,
      label: "Restore",
      onClick: () => onRestore(item),
      disabled: isBusy,
    },
    {
      icon: <HoverSwapIcon Icon={Trash} HoverIcon={Trash2} />,
      label: "Delete forever",
      onClick: () => onDelete(item),
      disabled: isBusy,
      danger: true,
    },
  ];

  return (
    <article
      className={`group relative overflow-hidden rounded-md border backdrop-blur-xl ${getPanelClass(isDark)}`}
    >
      <div className={cardActionsRevealClass}>
        <ResumeActionMenu
          isDark={isDark}
          items={menuItems}
          label={`Actions for ${item.title}`}
        />
      </div>
      <div
        className={`relative flex h-67.5 items-start justify-center overflow-hidden px-6 pt-5 opacity-70 grayscale ${
          isDark ? "bg-zinc-950/60" : "bg-slate-50/80"
        }`}
      >
        <ResumeThumbnail
          title={item.title}
          content={item.content}
          pageSize={pageSize}
        />
      </div>

      <div
        className={`relative space-y-3 border-t p-5 ${
          isDark
            ? "border-zinc-800/80 bg-zinc-950/35"
            : "border-slate-200 bg-white/60"
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <h3
              title={item.title}
              className="line-clamp-2 min-w-0 wrap-break-word text-sm font-semibold tracking-tight sm:text-[15px]"
            >
              {item.title}
            </h3>
            {item.tone ? (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${getStatusBadgeClass(item.tone, isDark)}`}
              >
                {item.tone}
              </span>
            ) : null}
          </div>
          <p className={`text-xs ${getMutedTextClass(isDark)}`}>
            {item.trashed}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onRestore(item)}
          disabled={isBusy}
          aria-label={`Restore ${item.title}`}
          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors cursor-pointer select-none disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? "border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:text-zinc-50" : "border-slate-200 text-slate-700 hover:border-slate-300 hover:text-slate-950"}`}
        >
          <ArchiveRestore className="h-3.5 w-3.5" />
          Restore
        </button>
      </div>
    </article>
  );
};

export default TrashResumeCard;
