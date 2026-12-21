import ResumeThumbnail from "./ResumeThumbnail";
import { ResumeCardActions } from "./ResumeCardActions";
import {
  getInteractivePanelClass,
  getMutedTextClass,
  getStatusBadgeClass,
  getSubtleTextClass,
} from "./resumeStyles";
import { useLanguage } from "../../../context/LanguageContext";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Lock } from "lucide-react";

const ResumeCard = ({
  item,
  isDark,
  viewMode,
  onFavorite,
  onEdit,
  onRename,
  onDetails,
  onDuplicate,
  onLock,
  onDelete,
  isLocking,
  isDuplicating,
  isFavoriting,
  isSelecting = false,
  isSelected = false,
  onToggleSelect,
  pageSize,
}) => {
  const { t } = useLanguage();
  const [isShaking, setIsShaking] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const handleFavorite = () => onFavorite?.(item);
  const handleEdit = () => {
    if (isOpening) return;
    setIsOpening(true);
    window.setTimeout(() => onEdit?.(item), 150);
  };
  const handleRename = () => onRename?.(item);
  const handleDetails = () => onDetails?.(item);
  const handleDuplicate = () => onDuplicate?.(item);
  const handleLock = () => onLock?.(item);
  const handleDelete = () => {
    if (item.locked) {
      setIsShaking(true);
      toast.error("Unlock this resume before deleting it.");
      return;
    }

    onDelete?.(item);
  };
  const handleToggleSelect = () => {
    if (item.locked) {
      setIsShaking(true);
      toast.error("Unlock this resume before moving it to trash.");
      return;
    }

    onToggleSelect?.(item);
  };
  const handleCardClick = isSelecting ? handleToggleSelect : handleEdit;
  const selectedClass = isSelected ? "ring-1 ring-accent-500/70" : "";
  const cardControls = isSelecting ? (
    <button
      type="button"
      role="checkbox"
      aria-checked={isSelected}
      aria-disabled={item.locked}
      aria-label={`Select ${item.title}`}
      title={item.locked ? "Locked resumes can't be moved to trash" : undefined}
      onClick={(event) => {
        event.stopPropagation();
        handleToggleSelect();
      }}
      className={`absolute right-1 top-1 z-20 inline-flex h-4 w-4 items-center justify-center transition-colors cursor-pointer ${
        isSelected
          ? isDark
            ? "bg-white text-black"
            : "bg-black text-white"
          : isDark
            ? "border-zinc-700 bg-zinc-950/85 text-zinc-500"
            : "border-slate-300 bg-white/90 text-slate-400"
      } ${item.locked ? "opacity-60 cursor-not-allowed!" : ""}`}
    >
      {item.locked ? (
        <Lock className="h-3 w-3" />
      ) : isSelected ? (
        <Check className="h-3 w-3" strokeWidth={3} />
      ) : null}
    </button>
  ) : (
    <ResumeCardActions
      isDark={isDark}
      isLocked={item.locked}
      isLocking={isLocking}
      isFavorite={item.favorite}
      isFavoriting={isFavoriting}
      isDuplicating={isDuplicating}
      onFavorite={handleFavorite}
      onEdit={handleEdit}
      onRename={handleRename}
      onDetails={handleDetails}
      onDuplicate={handleDuplicate}
      onLock={handleLock}
      onDelete={handleDelete}
    />
  );

  if (viewMode === "list") {
    return (
      <article
        className={`group relative grid overflow-hidden rounded-md border backdrop-blur-xl sm:grid-cols-2 cursor-pointer transition-opacity duration-150 ${isShaking ? "animate-resume-shake" : ""} ${isOpening ? "opacity-50" : ""} ${selectedClass} ${getInteractivePanelClass(isDark)}`}
        onAnimationEnd={() => setIsShaking(false)}
        onClick={handleCardClick}
      >
        <div
          className={`absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100 ${
            isDark ? "bg-accent-500/3" : "bg-accent-500/5"
          }`}
        />
        {cardControls}

        <div className="relative flex flex-col justify-center p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <h3
            title={t(item.title)}
            className="line-clamp-2 min-w-0 wrap-break-word text-sm font-semibold tracking-tight sm:text-[15px]"
          >
              {t(item.title)}
            </h3>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${getStatusBadgeClass(item.tone, isDark)}`}
            >
              {t(item.tone)}
            </span>
          </div>
          <p className={`mt-2 text-xs ${getMutedTextClass(isDark)}`}>
            {t(item.updated)}
          </p>

          <div
            className={`mt-3 flex flex-wrap gap-2 text-[10px] ${getSubtleTextClass(isDark)}`}
          >
            <span
              className={`rounded-full px-2.5 py-1 ${
                isDark
                  ? "bg-zinc-950/90 text-zinc-400"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {item.candidate}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 ${
                isDark
                  ? "bg-zinc-950/90 text-zinc-400"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {t(item.role)}
            </span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`group relative overflow-hidden rounded-md border backdrop-blur-xl hover:-translate-y-0.5 cursor-pointer transition-opacity duration-150 ${isShaking ? "animate-resume-shake" : ""} ${isOpening ? "opacity-50" : ""} ${selectedClass} ${getInteractivePanelClass(isDark)}`}
      onAnimationEnd={() => setIsShaking(false)}
      onClick={handleCardClick}
    >
      <div
        className={`absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100 ${
          isDark ? "bg-accent-500/3" : "bg-accent-500/5"
        }`}
      />
      {cardControls}
      <div
        className={`relative flex h-67.5 items-start justify-center overflow-hidden px-6 pt-5 ${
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
        className={`relative space-y-1 border-t p-5 ${
          isDark
            ? "border-zinc-800/80 bg-zinc-950/35"
            : "border-slate-200 bg-white/60"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <h3
            title={t(item.title)}
            className="line-clamp-2 min-w-0 wrap-break-word text-sm font-semibold tracking-tight sm:text-[15px]"
          >
            {t(item.title)}
          </h3>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${getStatusBadgeClass(item.tone, isDark)}`}
          >
            {t(item.tone)}
          </span>
        </div>
        <p className={`text-xs ${getMutedTextClass(isDark)}`}>
          {t(item.updated)}
        </p>
      </div>
    </article>
  );
};

export default ResumeCard;
