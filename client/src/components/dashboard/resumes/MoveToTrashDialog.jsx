import { useEffect, useEffectEvent, useId } from "react";
import { motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import { getMutedTextClass, getPanelClass } from "./resumeStyles";

const MAX_LISTED_TITLES = 5;

const MoveToTrashDialog = ({
  isDark,
  resumes,
  isSubmitting = false,
  title,
  description,
  confirmLabel,
  pendingLabel = "Moving…",
  onCancel,
  onConfirm,
}) => {
  const id = useId();
  const count = resumes.length;
  const label = `${count} resume${count === 1 ? "" : "s"}`;
  const hiddenCount = count - MAX_LISTED_TITLES;
  const heading = title ?? `Move ${label} to trash?`;
  const message =
    description ??
    `${count === 1 ? "This resume" : "These resumes"} will be moved to Trash. You can restore ${count === 1 ? "it" : "them"} from the Trash page.`;
  const actionLabel = confirmLabel ?? `Move ${label} to trash`;

  const handleClose = useEffectEvent(() => {
    if (!isSubmitting) onCancel();
  });
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") handleClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const buttonClass =
    "select-none inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button
        type="button"
        aria-label="Close move to trash dialog"
        className="absolute inset-0 bg-zinc-950/70"
        onClick={() => {
          if (!isSubmitting) onCancel();
        }}
      />
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.98 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className={`relative w-full max-w-md rounded-md border p-5 ${getPanelClass(isDark)} ${isDark ? "bg-zinc-950 text-zinc-100" : "bg-white text-slate-950"}`}
      >
        <h2
          id={`${id}-title`}
          className="flex items-center gap-2 text-base font-semibold tracking-tight"
        >
          <Trash2 className="h-4.5 w-4.5 text-red-500" />
          {heading}
        </h2>
        <p
          id={`${id}-description`}
          className={`mt-2 text-xs leading-relaxed ${getMutedTextClass(isDark)}`}
        >
          {message}
        </p>
        <ul
          className={`mt-4 space-y-1 rounded-md border px-3 py-2.5 text-xs ${isDark ? "border-zinc-800 text-zinc-300" : "border-slate-200 text-slate-700"}`}
        >
          {resumes.slice(0, MAX_LISTED_TITLES).map((resume) => (
            <li key={resume.id} className="truncate">
              {resume.title}
            </li>
          ))}
          {hiddenCount > 0 ? (
            <li className={getMutedTextClass(isDark)}>
              and {hiddenCount} more
            </li>
          ) : null}
        </ul>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            autoFocus
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className={`${buttonClass} ${isDark ? "border-zinc-800 text-zinc-300 hover:border-zinc-700" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={`${buttonClass} border-red-600 bg-red-600 text-white hover:border-red-700 hover:bg-red-700`}
          >
            {isSubmitting ? (
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                aria-hidden="true"
              />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            {isSubmitting ? pendingLabel : actionLabel}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default MoveToTrashDialog;
