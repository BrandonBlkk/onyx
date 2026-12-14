import { useEffect, useEffectEvent, useId, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Download, FileJson, FileText, FileType2, X } from "lucide-react";
import {
  getPanelClass,
  getMutedTextClass,
  getSubtleTextClass,
} from "./resumeStyles";
import {
  EXPORT_FORMATS,
  sanitizeFileName,
  withExtension,
} from "../../../utils/resumeExport";

const formatIcons = { pdf: FileText, word: FileType2, json: FileJson };

const ExportResumeModal = ({
  isDark,
  resumeTitle,
  pageSizeLabel,
  isExporting = false,
  onClose,
  onExport,
}) => {
  const id = useId();
  const [format, setFormat] = useState("pdf");
  const [fileName, setFileName] = useState(() => sanitizeFileName(resumeTitle));
  const baseName = sanitizeFileName(fileName, resumeTitle);
  const resolvedFileName = withExtension(baseName, format);

  const handleClose = useEffectEvent(() => {
    if (!isExporting) onClose();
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

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isExporting) return;
    onExport({ format, baseName, fileName: resolvedFileName });
  };

  const labelClass = `text-[11px] font-semibold uppercase tracking-[0.18em] ${isDark ? "text-zinc-400" : "text-slate-500"}`;
  const secondaryButtonClass = `inline-flex items-center justify-center rounded-md border px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${isDark ? "border-zinc-800 text-zinc-300 hover:border-zinc-700" : "border-slate-200 text-slate-700 hover:border-slate-300"}`;
  const primaryButtonClass = `inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${isDark ? "border-white bg-white text-zinc-950 hover:bg-zinc-200" : "border-slate-950 bg-slate-950 text-white hover:bg-slate-800"}`;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button
        type="button"
        aria-label="Close export dialog"
        className="absolute inset-0 bg-zinc-950/70"
        onClick={() => {
          if (!isExporting) onClose();
        }}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.98 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className={`relative w-full max-w-lg overflow-hidden rounded-md border ${getPanelClass(isDark)}`}
      >
        <form
          onSubmit={handleSubmit}
          className={`p-4 sm:p-5 ${isDark ? "bg-zinc-950 text-zinc-100" : "bg-white text-slate-950"}`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id={`${id}-title`}
                className="flex items-center gap-2 text-lg font-semibold tracking-tight"
              >
                <Download className="h-4.5 w-4.5 text-accent-500" /> Export
                resume
              </h2>
              <p
                id={`${id}-description`}
                className={`mt-1.5 text-xs leading-relaxed ${getMutedTextClass(isDark)}`}
              >
                Download this resume exactly as it appears in the preview.
              </p>
              <p className={`mt-1 text-xs ${getMutedTextClass(isDark)}`}>
                Page size:{" "}
                <span className="font-semibold">{pageSizeLabel}</span> ·{" "}
                <Link
                  to="/settings/preferences"
                  className="text-accent-500 underline-offset-2 hover:underline"
                >
                  Change in Preferences
                </Link>
              </p>
            </div>
            <button
              type="button"
              aria-label="Close export dialog"
              onClick={onClose}
              disabled={isExporting}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer disabled:opacity-60 ${isDark ? "border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900" : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"}`}
            >
              <X className="h-4.5 w-4.5" strokeWidth={1.9} />
            </button>
          </div>

          <div
            className={`mt-5 space-y-5 border-t pt-5 ${isDark ? "border-zinc-800/80" : "border-slate-200"}`}
          >
            <fieldset>
              <legend className={labelClass}>Download type</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {Object.values(EXPORT_FORMATS).map((option) => {
                  const Icon = formatIcons[option.id];
                  const selected = format === option.id;
                  return (
                    <label
                      key={option.id}
                      className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-md border px-2 py-3 text-center transition-colors has-focus-visible:ring-2 has-focus-visible:ring-accent-500/60 ${selected ? (isDark ? "border-zinc-200 bg-zinc-900" : "border-slate-900 bg-slate-50") : isDark ? "border-zinc-800 hover:border-zinc-700" : "border-slate-200 hover:border-slate-300"}`}
                    >
                      <input
                        type="radio"
                        name={`${id}-format`}
                        value={option.id}
                        checked={selected}
                        onChange={() => setFormat(option.id)}
                        className="sr-only"
                      />
                      <Icon
                        className={`h-5 w-5 ${selected ? "text-accent-500" : getSubtleTextClass(isDark)}`}
                        strokeWidth={1.8}
                      />
                      <span className="text-[13px] font-semibold">
                        {option.label}
                        {option.id === "pdf" ? (
                          <span
                            className={`ml-1 text-[10px] font-medium ${getSubtleTextClass(isDark)}`}
                          >
                            (default)
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={`text-[11px] leading-tight ${getSubtleTextClass(isDark)}`}
                      >
                        {option.description}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <label className="block">
              <span className={labelClass}>File name</span>
              <div
                className={`mt-2 flex items-center rounded-lg border text-[13px] focus-within:border-zinc-500 ${isDark ? "border-zinc-800 bg-[#0d0d0e]" : "border-slate-300 bg-[#fcfcfc]"}`}
              >
                <input
                  autoFocus
                  type="text"
                  value={fileName}
                  onChange={(event) => setFileName(event.target.value)}
                  placeholder={sanitizeFileName(resumeTitle)}
                  maxLength={150}
                  className={`min-w-0 flex-1 bg-transparent px-3.5 py-2.5 outline-none ${isDark ? "text-zinc-100 placeholder:text-zinc-500" : "text-slate-950 placeholder:text-slate-400"}`}
                />
                <span
                  className={`select-none pr-3.5 ${getSubtleTextClass(isDark)}`}
                >
                  .{EXPORT_FORMATS[format].extension}
                </span>
              </div>
              <span
                className={`mt-1.5 block text-[11px] ${getSubtleTextClass(isDark)}`}
              >
                Only changes the downloaded file name — your resume title stays
                the same. Leave empty to use the resume title.
              </span>
            </label>

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end select-none">
              <button
                type="button"
                onClick={onClose}
                disabled={isExporting}
                className={secondaryButtonClass}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isExporting}
                className={primaryButtonClass}
              >
                {isExporting ? (
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                    aria-hidden="true"
                  />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                {isExporting
                  ? "Preparing…"
                  : `Export ${EXPORT_FORMATS[format].label}`}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

export default ExportResumeModal;
