import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Download,
  GripVertical,
  Minus,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  ScanSearch,
  Share2,
  Trash2,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import Sidebar from "../../components/dashboard/sidebar/Sidebar";
import PageContentTransition from "../../components/ui/PageContentTransition";
import { useAuth } from "../../context/useAuth";
import { useTheme } from "../../context/ThemeContext";
import { useResumeHistory } from "../../hooks/useResumeHistory";
import { useUserPreferences } from "../../hooks/useUserPreferences";
import { useResizableWidth } from "../../hooks/useResizableWidth";
import { validateResumeDraft } from "../../utils/resumeValidation";
import {
  EXPORT_FORMATS,
  buildResumeJson,
  buildResumeWordHtml,
  downloadFile,
  printResumePdf,
} from "../../utils/resumeExport";
import {
  UnsupportedPdfTextError,
  createResumePdf,
} from "../../utils/resumePdf";
import ExportResumeModal from "../../components/dashboard/resumes/ExportResumeModal";
import ResumeDocument from "../../components/dashboard/resumes/ResumeDocument";
import {
  contentFromResume,
  emptyContent,
  normaliseContent,
} from "../../utils/resumeContent";
import { getPageSize } from "../../utils/pageSizes";

const sameDraft = (first, second) =>
  JSON.stringify(first) === JSON.stringify(second);

const createDraft = (title = "", content = emptyContent()) => ({
  title,
  content: normaliseContent(content),
});

const ResumeEditor = () => {
  const { resumeId } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const { isDark } = useTheme();
  const { draft, updateDraft, resetHistory, undo, redo, canUndo, canRedo } =
    useResumeHistory(createDraft());
  const { title, content } = draft;
  const [skill, setSkill] = useState("");
  const [previewZoom, setPreviewZoom] = useState(100);
  const [activeSection, setActiveSection] = useState("details");
  const [editorTab, setEditorTab] = useState("write");
  const [isLoading, setIsLoading] = useState(true);
  const [isManualSaving, setIsManualSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState("saved");
  const [validationErrors, setValidationErrors] = useState({});
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const { preferences, isLoaded: preferencesLoaded } =
    useUserPreferences(token);
  // Until preferences arrive we neither auto-save nor treat saves as automatic.
  const autoSave = preferencesLoaded && preferences.autoSave !== false;
  const pageSize = getPageSize(preferences.pageSize);
  const draftRef = useRef(draft);
  const savedDraftRef = useRef(draft);
  const saveInFlightRef = useRef(false);
  const pendingManualSaveRef = useRef(false);
  const saveLatestRef = useRef(null);
  const autoSaveRef = useRef(autoSave);
  const articleRef = useRef(null);
  const previewScrollRef = useRef(null);
  const [isPreviewScrolled, setIsPreviewScrolled] = useState(false);
  const {
    width: sidebarWidth,
    isResizing: isSidebarResizing,
    handleProps: sidebarResizeHandleProps,
  } = useResizableWidth({
    storageKey: "onyx-editor-sidebar-width",
    defaultWidth: 320,
  });

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  useEffect(() => {
    autoSaveRef.current = autoSave;
  }, [autoSave]);
  const updateTitle = useCallback(
    (nextTitle) =>
      updateDraft((current) => ({ ...current, title: nextTitle }), {
        type: "text",
        key: "title",
        getText: (current) => current.title,
      }),
    [updateDraft],
  );
  const updateContent = useCallback(
    (updater, history) =>
      updateDraft(
        (current) => ({
          ...current,
          content: normaliseContent(
            typeof updater === "function" ? updater(current.content) : updater,
          ),
        }),
        history,
      ),
    [updateDraft],
  );

  // `manual` marks user-initiated saves (button / Ctrl+S). Only those show the button
  // loading state, and only when auto-save is off; background saves stay invisible.
  const saveLatest = useCallback(
    async ({ silent = false, manual = false } = {}) => {
      if (!token) return false;
      if (saveInFlightRef.current) {
        // Don't drop a manual save that collides with a background save; run it afterwards.
        if (manual) pendingManualSaveRef.current = true;
        return false;
      }
      const snapshot = draftRef.current;
      const errors = validateResumeDraft(snapshot);
      setValidationErrors(errors);
      if (!snapshot.title.trim()) {
        setSaveStatus("attention");
        if (!silent) toast.error("A resume title is required before saving.");
        return false;
      }
      const showButtonLoading = manual && !autoSaveRef.current;
      saveInFlightRef.current = true;
      if (showButtonLoading) setIsManualSaving(true);
      setSaveStatus("saving");
      try {
        const response = await fetch(
          `/onyx/api/v1/resumes/${encodeURIComponent(resumeId)}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              title: snapshot.title.trim(),
              summary: snapshot.content.summary.trim(),
              content: snapshot.content,
            }),
          },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(data.message || "Unable to save your resume.");
        savedDraftRef.current = snapshot;
        setSaveStatus(Object.keys(errors).length ? "attention" : "saved");
        if (!silent)
          toast.success(
            Object.keys(errors).length
              ? "Resume saved. Review the highlighted fields before exporting."
              : "Resume saved.",
          );
        return true;
      } catch (error) {
        setSaveStatus("failed");
        if (!silent)
          toast.error(error.message || "Unable to save your resume.");
        return false;
      } finally {
        saveInFlightRef.current = false;
        if (showButtonLoading) setIsManualSaving(false);
        const changedDuringSave = !sameDraft(draftRef.current, snapshot);
        if (pendingManualSaveRef.current) {
          pendingManualSaveRef.current = false;
          window.setTimeout(() => {
            saveLatestRef.current?.({ manual: true });
          }, 0);
        } else if (changedDuringSave && autoSaveRef.current) {
          window.setTimeout(() => {
            saveLatestRef.current?.({ silent: true });
          }, 0);
        } else if (changedDuringSave) {
          setSaveStatus("unsaved");
        }
      }
    },
    [resumeId, token],
  );

  useEffect(() => {
    saveLatestRef.current = saveLatest;
  }, [saveLatest]);

  useEffect(() => {
    const controller = new AbortController();
    const loadResume = async () => {
      try {
        const response = await fetch(
          `/onyx/api/v1/resumes/${encodeURIComponent(resumeId)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(data.message || "Unable to load this resume.");
        const loadedDraft = createDraft(
          data.title || "",
          contentFromResume(data, user?.fullname),
        );
        resetHistory(loadedDraft);
        savedDraftRef.current = loadedDraft;
      } catch (error) {
        if (error.name !== "AbortError") {
          toast.error(error.message || "Unable to load this resume.");
          navigate("/dashboard/resumes");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    if (token) loadResume();
    return () => controller.abort();
  }, [navigate, resetHistory, resumeId, token, user]);

  useEffect(() => {
    if (isLoading) return undefined;
    if (sameDraft(draft, savedDraftRef.current)) {
      // e.g. undo back to the last saved state
      setSaveStatus((current) =>
        current === "unsaved" || current === "failed" ? "saved" : current,
      );
      return undefined;
    }
    setSaveStatus("unsaved");
    if (!autoSave) return undefined;
    const timer = window.setTimeout(() => {
      saveLatest({ silent: true });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [autoSave, draft, isLoading, saveLatest]);

  // Leaving the editor inside the debounce window would otherwise drop the latest edits.
  useEffect(
    () => () => {
      const snapshot = draftRef.current;
      if (
        !autoSaveRef.current ||
        !token ||
        !snapshot.title.trim() ||
        sameDraft(snapshot, savedDraftRef.current)
      )
        return;
      fetch(`/onyx/api/v1/resumes/${encodeURIComponent(resumeId)}`, {
        method: "PUT",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: snapshot.title.trim(),
          summary: snapshot.content.summary.trim(),
          content: snapshot.content,
        }),
      }).catch(() => {});
    },
    [resumeId, token],
  );

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        event.shiftKey ? redo() : undo();
      }
      if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      }
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveLatest({ manual: true });
      }
    };
    const warnBeforeLeaving = (event) => {
      if (
        JSON.stringify(draftRef.current) ===
        JSON.stringify(savedDraftRef.current)
      )
        return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("beforeunload", warnBeforeLeaving);
    };
  }, [redo, saveLatest, undo]);

  const updatePersonal = (field, value) =>
    updateContent(
      (current) => ({
        ...current,
        personal: { ...current.personal, [field]: value },
      }),
      {
        type: "text",
        key: `personal.${field}`,
        getText: (current) => current.content.personal[field],
      },
    );
  const updateListItem = (list, index, field, value) =>
    updateContent(
      (current) => ({
        ...current,
        [list]: current[list].map((item, itemIndex) =>
          itemIndex === index ? { ...item, [field]: value } : item,
        ),
      }),
      {
        type: "text",
        key: `${list}.${index}.${field}`,
        getText: (current) => current.content[list][index]?.[field],
      },
    );
  const addListItem = (list, item) =>
    updateContent((current) => ({
      ...current,
      [list]: [...current[list], item],
    }));
  const removeListItem = (list, index) =>
    updateContent((current) => ({
      ...current,
      [list]: current[list].filter((_, itemIndex) => itemIndex !== index),
    }));
  const selectSection = (section) => {
    setEditorTab("write");
    setActiveSection(section);
    window.setTimeout(
      () =>
        document
          .querySelector(`[data-editor-section="${section}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
      0,
    );
  };
  const resetPreview = () => {
    const scroller = previewScrollRef.current;
    const zoomLayer = scroller?.querySelector("[data-preview-zoom]");
    const scrollToTop = () => scroller?.scrollTo({ top: 0, left: 0 });
    if (zoomLayer && previewZoom !== 100) {
      const handleZoomEnd = (event) => {
        if (event.target !== zoomLayer) return;
        zoomLayer.removeEventListener("transitionend", handleZoomEnd);
        zoomLayer.removeEventListener("transitioncancel", handleZoomEnd);
        if (event.type === "transitionend") scrollToTop();
      };
      zoomLayer.addEventListener("transitionend", handleZoomEnd);
      zoomLayer.addEventListener("transitioncancel", handleZoomEnd);
    }
    setPreviewZoom(100);
    scrollToTop();
  };
  const handlePreviewScroll = (event) => {
    const { scrollTop, scrollLeft } = event.currentTarget;
    setIsPreviewScrolled(scrollTop > 0 || scrollLeft > 0);
  };
  const handlePreviewWheel = (event) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    setPreviewZoom((current) =>
      Math.min(150, Math.max(50, current + (event.deltaY < 0 ? 10 : -10))),
    );
  };

  const saveResume = () => saveLatest({ manual: true });
  const openExport = () => {
    const errors = validateResumeDraft(draftRef.current);
    setValidationErrors(errors);
    if (Object.keys(errors).length) {
      setEditorTab("write");
      toast.error("Fix the highlighted resume fields before exporting.");
      return;
    }
    setIsExportOpen(true);
  };
  const exportResume = async ({ format, baseName, fileName }) => {
    setIsExporting(true);
    try {
      // Export never forces a save when auto-save is off; with it on, flush pending edits first.
      if (
        autoSaveRef.current &&
        !sameDraft(draftRef.current, savedDraftRef.current)
      )
        await saveLatest({ silent: true });
      const snapshot = draftRef.current;
      let data;
      if (format === "pdf")
        data = await createResumePdf(articleRef.current, {
          title: snapshot.title.trim() || baseName,
          pageSize: pageSize.id,
        });
      else
        data =
          format === "word"
            ? buildResumeWordHtml(snapshot, pageSize.id)
            : buildResumeJson(snapshot, { pageSize: pageSize.id });
      downloadFile(data, EXPORT_FORMATS[format].mime, fileName);
      setIsExportOpen(false);
      toast.success(`Downloaded ${fileName}`);
    } catch (error) {
      if (error instanceof UnsupportedPdfTextError) {
        // The built-in PDF fonts can't show e.g. Myanmar script; the browser's own PDF printer can.
        setIsExportOpen(false);
        toast.info(
          `This resume uses characters that need the browser's PDF printer. Choose "Save as PDF" in the print dialog.`,
        );
        try {
          await printResumePdf(articleRef.current, baseName, pageSize.id);
        } catch (printError) {
          toast.error(printError.message || "Unable to export your resume.");
        }
        return;
      }
      toast.error(error.message || "Unable to export your resume.");
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading)
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className={`flex min-h-screen items-center justify-center ${isDark ? "bg-zinc-950 text-zinc-400" : "bg-slate-50 text-slate-500"}`}
      >
        <div className="flex flex-col items-center gap-3 text-sm">
          <span
            className="h-7 w-7 animate-spin rounded-full border-2 border-current border-t-transparent"
            aria-hidden="true"
          />
          Loading resume editor…
        </div>
      </motion.div>
    );
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      style={{ "--editor-sidebar-width": `${sidebarWidth}px` }}
      className={`h-screen overflow-hidden ${isDark ? "bg-zinc-950 text-zinc-100" : "bg-[#f5f7fb] text-slate-950"}`}
    >
      <Sidebar
        isDark={isDark}
        isEditor
        width={sidebarWidth}
        isResizing={isSidebarResizing}
        resizeHandleProps={sidebarResizeHandleProps}
      >
        <EditorFields
          title={title}
          content={content}
          skill={skill}
          isDark={isDark}
          activeSection={activeSection}
          editorTab={editorTab}
          resumeId={resumeId}
          errors={validationErrors}
          onActivate={selectSection}
          onTitleChange={updateTitle}
          onPersonalChange={updatePersonal}
          onContentChange={updateContent}
          onListChange={updateListItem}
          onListAdd={addListItem}
          onListRemove={removeListItem}
          onSkillChange={setSkill}
          onSkillAdd={() => {
            const nextSkill = skill.trim();
            if (
              nextSkill &&
              !content.skills.some(
                (item) =>
                  item.toLocaleLowerCase() === nextSkill.toLocaleLowerCase(),
              )
            )
              addListItem("skills", nextSkill);
            setSkill("");
          }}
        />
      </Sidebar>
      <PageContentTransition className="h-full overflow-hidden lg:ml-(--editor-sidebar-width) p-3 sm:p-5">
        <main className="mx-auto flex h-full max-w-7xl flex-col">
          <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <Link
                to="/dashboard/resumes"
                className={`inline-flex items-center gap-1 text-xs ${isDark ? "text-zinc-400 hover:text-zinc-100" : "text-slate-600 hover:text-slate-950"}`}
              >
                <ChevronLeft className="h-4 w-4" /> All resumes
              </Link>
              <h1 className="mt-1 text-xl font-semibold tracking-tight">
                Resume editor
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <span
                role="status"
                title={
                  preferencesLoaded
                    ? `Auto-save is ${autoSave ? "on" : "off"} (change it in Settings → Preferences)`
                    : undefined
                }
                className={`hidden text-xs sm:inline ${saveStatus === "failed" ? "text-rose-500" : saveStatus === "attention" ? "text-amber-600" : isDark ? "text-zinc-400" : "text-slate-500"}`}
              >
                {saveStatus === "saving"
                  ? "Saving…"
                  : saveStatus === "failed"
                    ? "Save failed"
                    : saveStatus === "attention"
                      ? "Saved with checks"
                      : saveStatus === "unsaved"
                        ? "Unsaved changes"
                        : "Saved"}
                {preferencesLoaded && !autoSave ? " · Auto-save off" : ""}
              </span>
              <div
                className={`hidden items-center gap-1 p-1 sm:flex ${isDark ? "border-zinc-700" : "border-slate-300"}`}
                aria-label="Editing history"
              >
                <button
                  type="button"
                  onClick={undo}
                  disabled={!canUndo}
                  aria-label="Undo (Ctrl+Z)"
                  className="rounded p-1 disabled:opacity-35 cursor-pointer"
                >
                  <Undo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={redo}
                  disabled={!canRedo}
                  aria-label="Redo (Ctrl+Y)"
                  className="rounded p-1 disabled:opacity-35 cursor-pointer"
                >
                  <Redo2 className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={openExport}
                aria-haspopup="dialog"
                className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium cursor-pointer select-none ${
                  isDark
                    ? "border-zinc-700 text-zinc-200 hover:bg-zinc-900"
                    : "border-slate-300 text-slate-700 hover:bg-white"
                }`}
              >
                <Download className="h-4 w-4" /> Export resume
              </button>

              {preferences.autoSave == false && (
                <button
                  type="button"
                  onClick={saveResume}
                  disabled={isManualSaving}
                  aria-busy={isManualSaving}
                  className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition disabled:opacity-60 cursor-pointer ${
                    isDark
                      ? "bg-white text-zinc-900"
                      : "bg-slate-900 text-white"
                  }`}
                >
                  {isManualSaving ? (
                    <span
                      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                      aria-hidden="true"
                    />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}{" "}
                  {isManualSaving ? "Saving..." : "Save resume"}
                </button>
              )}
            </div>
          </header>
          <div className="min-h-0 flex-1">
            <section
              className={`flex h-full min-w-0 flex-col rounded-lg border p-3 sm:p-6 ${isDark ? "border-zinc-800 bg-zinc-900/30" : "border-slate-200 bg-slate-100/70"}`}
              aria-label={`${pageSize.label} resume preview`}
            >
              <div className="mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-1 text-xs">
                <span className={isDark ? "text-zinc-400" : "text-slate-500"}>
                  Live preview
                </span>
                <EditorTabs
                  activeTab={editorTab}
                  onChange={setEditorTab}
                  isDark={isDark}
                />
                <div className="flex items-center justify-end gap-2">
                  <div
                    className={`flex items-center rounded-md border ${isDark ? "border-zinc-700" : "border-slate-300"}`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewZoom((current) => Math.max(50, current - 10))
                      }
                      disabled={previewZoom <= 50}
                      aria-label="Zoom out"
                      className="p-1 disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5 cursor-pointer" />
                    </button>
                    <span className="min-w-11 text-center">{previewZoom}%</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewZoom((current) => Math.min(150, current + 10))
                      }
                      disabled={previewZoom >= 150}
                      aria-label="Zoom in"
                      className="p-1 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5 cursor-pointer" />
                    </button>
                    <button
                      type="button"
                      onClick={resetPreview}
                      disabled={previewZoom === 100 && !isPreviewScrolled}
                      aria-label="Reset preview to 100% and scroll to top"
                      title="Reset to 100% and top"
                      className={`border-l p-1 cursor-pointer disabled:cursor-default disabled:opacity-40 ${isDark ? "border-zinc-700" : "border-slate-300"}`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 select-none ${isDark ? "border-zinc-700 text-zinc-400" : "border-slate-300 text-slate-500"}`}
                  >
                    {pageSize.label}
                  </span>
                </div>
              </div>
              <div
                ref={previewScrollRef}
                className="min-h-0 flex-1 overflow-auto p-2"
                onScroll={handlePreviewScroll}
                onWheel={handlePreviewWheel}
              >
                <div
                  data-preview-zoom
                  className="origin-top transition-transform duration-150"
                  style={{ transform: `scale(${previewZoom / 100})` }}
                >
                  <div className="relative mx-auto w-full max-w-155">
                    <ResumeDocument
                      articleRef={articleRef}
                      title={title}
                      content={content}
                      pageSize={pageSize.id}
                    />
                    <PreviewInteractionOverlay
                      articleRef={articleRef}
                      content={content}
                      activeSection={activeSection}
                      onSelect={selectSection}
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>
        </main>
      </PageContentTransition>
      <AnimatePresence>
        {isExportOpen ? (
          <ExportResumeModal
            isDark={isDark}
            resumeTitle={title}
            pageSizeLabel={pageSize.label}
            isExporting={isExporting}
            onClose={() => setIsExportOpen(false)}
            onExport={exportResume}
          />
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
};

const EditorTabs = ({ activeTab, onChange, isDark }) => (
  <nav
    aria-label="Resume editor mode"
    className={`flex items-center rounded-md border p-1.5 select-none ${isDark ? "border-zinc-700 bg-zinc-900" : "border-slate-300 bg-white"}`}
  >
    {[
      ["write", "Write"],
      ["design", "Design"],
      ["ats", "ATS"],
      ["share", "Share"],
    ].map(([id, label]) => (
      <button
        key={id}
        type="button"
        onClick={() => onChange(id)}
        className={`rounded-md px-2 py-1 font-medium transition-colors cursor-pointer ${activeTab === id ? (isDark ? "bg-zinc-700 text-white" : "bg-slate-900 text-white") : isDark ? "text-zinc-400 hover:text-zinc-100" : "text-slate-500 hover:text-slate-900"}`}
      >
        {label}
      </button>
    ))}
  </nav>
);

const EditorFields = ({
  title,
  content,
  skill,
  isDark,
  activeSection,
  editorTab,
  resumeId,
  errors,
  onActivate,
  onTitleChange,
  onPersonalChange,
  onContentChange,
  onListChange,
  onListAdd,
  onListRemove,
  onSkillChange,
  onSkillAdd,
}) => {
  const inputClass = `mt-1 w-full rounded-md border px-3 py-2 text-sm outline-none ${isDark ? "border-zinc-800 bg-zinc-900 text-zinc-100 focus:border-zinc-600" : "border-slate-300 bg-white text-slate-950 focus:border-slate-500"}`;
  const labelClass = `block text-xs font-medium ${isDark ? "text-zinc-300" : "text-slate-700"}`;
  const dividerClass = isDark ? "border-zinc-800" : "border-slate-200";
  const [expandedSections, setExpandedSections] = useState({
    details: true,
    summary: true,
    experience: true,
    education: false,
    skills: false,
  });
  const [sectionOrder, setSectionOrder] = useState([
    "details",
    "summary",
    "experience",
    "education",
    "skills",
  ]);
  const [draggedSection, setDraggedSection] = useState(null);
  const [dragOverSection, setDragOverSection] = useState(null);
  const toggleSection = (section) =>
    setExpandedSections((current) => ({
      ...current,
      [section]: !current[section],
    }));

  const moveSection = (target) => {
    if (!draggedSection || draggedSection === target) return;
    setSectionOrder((current) => {
      const next = current.filter((section) => section !== draggedSection);
      next.splice(next.indexOf(target), 0, draggedSection);
      return next;
    });
    setDraggedSection(null);
    setDragOverSection(null);
  };
  const sectionProps = (section) => ({
    sectionId: section,
    active: activeSection === section,
    isDropTarget:
      draggedSection &&
      draggedSection !== section &&
      dragOverSection === section,
    onActivate: () => onActivate(section),
    style: { order: sectionOrder.indexOf(section) + 1 },
    draggable: true,
    onDragStart: () => setDraggedSection(section),
    onDragOver: (event) => {
      event.preventDefault();
      setDragOverSection(section);
    },
    onDrop: () => moveSection(section),
    onDragEnd: () => {
      setDraggedSection(null);
      setDragOverSection(null);
    },
  });
  let tabBody;
  if (editorTab === "design") tabBody = <DesignEditor isDark={isDark} />;
  else if (editorTab === "ats")
    tabBody = (
      <AtsEditor
        content={content}
        isDark={isDark}
        inputClass={inputClass}
        labelClass={labelClass}
        onContentChange={onContentChange}
      />
    );
  else if (editorTab === "share")
    tabBody = <ShareEditor isDark={isDark} resumeId={resumeId} />;
  else
    tabBody = (
      <div className="flex flex-col gap-5 " aria-label="Resume editing sidebar">
        <p className={`text-xs ${isDark ? "text-zinc-400" : "text-slate-500"}`}>
          Edit the fields here. The preview is read-only.
        </p>
        <Field
          label="Resume title"
          value={title}
          onChange={onTitleChange}
          inputClass={inputClass}
          labelClass={labelClass}
          error={errors.title}
          required
        />
        <CollapsibleSection
          title="Personal details"
          isOpen={expandedSections.details}
          onToggle={() => toggleSection("details")}
          dividerClass={dividerClass}
          {...sectionProps("details")}
        >
          {[
            ["fullName", "Full name"],
            ["email", "Email"],
            ["phone", "Phone"],
            ["location", "Location"],
            ["website", "Website"],
          ].map(([field, label]) => (
            <Field
              key={field}
              label={label}
              type={
                field === "email"
                  ? "email"
                  : field === "phone"
                    ? "tel"
                    : field === "website"
                      ? "url"
                      : "text"
              }
              value={content.personal[field]}
              onChange={(value) => onPersonalChange(field, value)}
              inputClass={inputClass}
              labelClass={labelClass}
              error={errors[field]}
            />
          ))}
          <Field
            label="Professional headline"
            value={content.headline}
            onChange={(value) =>
              onContentChange((current) => ({ ...current, headline: value }), {
                type: "text",
                key: "headline",
                getText: (draft) => draft.content.headline,
              })
            }
            inputClass={inputClass}
            labelClass={labelClass}
          />
        </CollapsibleSection>
        <CollapsibleSection
          title="Professional summary"
          isOpen={expandedSections.summary}
          onToggle={() => toggleSection("summary")}
          dividerClass={dividerClass}
          {...sectionProps("summary")}
        >
          <textarea
            value={content.summary}
            onChange={(event) =>
              onContentChange(
                (current) => ({ ...current, summary: event.target.value }),
                {
                  type: "text",
                  key: "summary",
                  getText: (draft) => draft.content.summary,
                },
              )
            }
            rows="5"
            className={inputClass}
          />
        </CollapsibleSection>
        <CollapsibleSection
          title="Experience"
          isOpen={expandedSections.experience}
          onToggle={() => toggleSection("experience")}
          dividerClass={dividerClass}
          {...sectionProps("experience")}
        >
          <EditList
            list={content.experience}
            listName="experience"
            errors={errors}
            fields={[
              ["role", "Role"],
              ["company", "Company"],
              ["startDate", "Start date"],
              ["endDate", "End date"],
              ["description", "Description"],
            ]}
            onAdd={() =>
              onListAdd("experience", {
                role: "",
                company: "",
                startDate: "",
                endDate: "",
                description: "",
              })
            }
            onChange={(index, field, value) =>
              onListChange("experience", index, field, value)
            }
            onRemove={(index) => onListRemove("experience", index)}
            inputClass={inputClass}
            labelClass={labelClass}
          />
        </CollapsibleSection>
        <CollapsibleSection
          title="Education"
          isOpen={expandedSections.education}
          onToggle={() => toggleSection("education")}
          dividerClass={dividerClass}
          {...sectionProps("education")}
        >
          <EditList
            list={content.education}
            listName="education"
            errors={errors}
            fields={[
              ["school", "School"],
              ["degree", "Degree"],
              ["startDate", "Start date"],
              ["endDate", "End date"],
            ]}
            onAdd={() =>
              onListAdd("education", {
                school: "",
                degree: "",
                startDate: "",
                endDate: "",
              })
            }
            onChange={(index, field, value) =>
              onListChange("education", index, field, value)
            }
            onRemove={(index) => onListRemove("education", index)}
            inputClass={inputClass}
            labelClass={labelClass}
          />
        </CollapsibleSection>
        <CollapsibleSection
          title="Skills"
          isOpen={expandedSections.skills}
          onToggle={() => toggleSection("skills")}
          dividerClass={dividerClass}
          {...sectionProps("skills")}
        >
          <div className="flex flex-wrap gap-1.5">
            {content.skills.map((item, index) => (
              <span
                key={`${item}-${index}`}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs ${isDark ? "bg-zinc-800" : "bg-slate-100"}`}
              >
                {item}
                <button
                  type="button"
                  onClick={() => onListRemove("skills", index)}
                  aria-label={`Remove ${item}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          {errors.skills ? (
            <p className="text-xs text-rose-500">{errors.skills}</p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <input
              value={skill}
              onChange={(event) => onSkillChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onSkillAdd();
                }
              }}
              className={inputClass.replace("mt-1 ", "")}
              placeholder="Add a skill"
            />
            <button
              type="button"
              onClick={onSkillAdd}
              className="inline-flex items-center rounded-md border px-2 text-accent-500"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </CollapsibleSection>
      </div>
    );

  // Fade the sidebar content when switching tabs. EditorFields itself stays mounted, so the
  // Write tab's expanded sections and section order survive a round trip through other tabs.
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={editorTab}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.1, ease: "easeOut" }}
      >
        {tabBody}
      </motion.div>
    </AnimatePresence>
  );
};

const Field = ({
  label,
  value,
  onChange,
  inputClass,
  labelClass,
  type = "text",
  error,
  required = false,
}) => (
  <label className={labelClass}>
    {label}
    {required ? <span aria-hidden="true"> *</span> : null}
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`${inputClass} ${error ? "border-rose-500 focus:border-rose-500" : ""}`}
      aria-invalid={Boolean(error)}
      aria-describedby={
        error ? `${label.replaceAll(" ", "-").toLowerCase()}-error` : undefined
      }
    />
    {error ? (
      <span
        id={`${label.replaceAll(" ", "-").toLowerCase()}-error`}
        className="mt-1 block text-xs font-normal text-rose-500"
      >
        {error}
      </span>
    ) : null}
  </label>
);

const CollapsibleSection = ({
  title,
  isOpen,
  onToggle,
  dividerClass,
  sectionId,
  active,
  isDropTarget,
  onActivate,
  style,
  children,
  ...dragProps
}) => (
  <motion.section
    {...dragProps}
    layout="position"
    transition={{ layout: { duration: 0.22, ease: "easeOut" } }}
    data-editor-section={sectionId}
    style={style}
    onFocusCapture={onActivate}
    className={`relative border-t pt-4 transition-colors ${dividerClass} ${active ? "border-accent-500/80" : ""}`}
  >
    <AnimatePresence>
      {isDropTarget ? (
        <motion.div
          initial={{ opacity: 0, scaleX: 0.8 }}
          animate={{ opacity: 1, scaleX: 1 }}
          exit={{ opacity: 0, scaleX: 0.8 }}
          className="absolute -top-px left-0 right-0 z-10 flex origin-center items-center gap-2 text-[10px] font-semibold text-accent-500"
        >
          <span className="h-px flex-1 bg-red-500" />
          <span className="rounded-full bg-red-500 px-2 py-0.5 text-white">
            Move here
          </span>
          <span className="h-px flex-1 bg-red-500" />
        </motion.div>
      ) : null}
    </AnimatePresence>
    <button
      type="button"
      onClick={() => {
        onActivate();
        onToggle();
      }}
      aria-expanded={isOpen}
      className="flex w-full items-center justify-between text-left text-sm font-semibold cursor-pointer"
    >
      <span className="flex items-center gap-2">
        <GripVertical
          className="h-4 w-4 shrink-0 cursor-grab text-zinc-400 active:cursor-grabbing"
          aria-hidden="true"
        />
        <span>{title}</span>
      </span>
      <ChevronDown
        className={`h-4 w-4 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
      />
    </button>
    <AnimatePresence initial={false}>
      {isOpen ? (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="overflow-hidden"
        >
          <div className="mt-3 space-y-3">{children}</div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  </motion.section>
);

const DesignEditor = ({ isDark }) => {
  const panelClass = isDark
    ? "border-zinc-800 bg-zinc-900/70"
    : "border-slate-200 bg-white";
  return (
    <div className="space-y-5" aria-label="Resume design controls">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Palette className="h-4 w-4 text-accent-500" /> Design
        </h2>
        <p
          className={`mt-1 text-xs ${isDark ? "text-zinc-400" : "text-slate-500"}`}
        >
          Choose a look before exporting your resume.
        </p>
      </div>
      <section className={`rounded-md border p-3 ${panelClass}`}>
        <label className="block text-xs font-medium">
          Template
          <select
            defaultValue="professional"
            className={`mt-1 w-full rounded-md border px-3 py-2 text-sm ${isDark ? "border-zinc-700 bg-zinc-950" : "border-slate-300 bg-white"}`}
          >
            <option value="professional">Professional</option>
            <option value="minimal">Minimal</option>
            <option value="modern">Modern</option>
          </select>
        </label>
      </section>
      <section className={`rounded-md border p-3 ${panelClass}`}>
        <p className="text-xs font-medium">Accent color</p>
        <div className="mt-3 flex gap-2">
          {["bg-slate-800", "bg-blue-600", "bg-teal-600", "bg-rose-700"].map(
            (color) => (
              <button
                key={color}
                type="button"
                aria-label="Select accent color"
                className={`h-8 w-8 rounded-full ${color}`}
              />
            ),
          )}
        </div>
      </section>
    </div>
  );
};

const AtsEditor = ({
  content,
  isDark,
  inputClass,
  labelClass,
  onContentChange,
}) => (
  <div className="space-y-5" aria-label="ATS controls">
    <div>
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <ScanSearch className="h-4 w-4 text-accent-500" /> ATS
      </h2>
      <p
        className={`mt-1 text-xs ${isDark ? "text-zinc-400" : "text-slate-500"}`}
      >
        Use role-focused language and relevant keywords.
      </p>
    </div>
    <Field
      label="Target job title"
      value={content.headline}
      onChange={(headline) =>
        onContentChange((current) => ({ ...current, headline }), {
          type: "text",
          key: "headline",
          getText: (draft) => draft.content.headline,
        })
      }
      inputClass={inputClass}
      labelClass={labelClass}
    />
    <label className={labelClass}>
      Professional summary
      <textarea
        value={content.summary}
        onChange={(event) =>
          onContentChange(
            (current) => ({ ...current, summary: event.target.value }),
            {
              type: "text",
              key: "summary",
              getText: (draft) => draft.content.summary,
            },
          )
        }
        rows="6"
        className={inputClass}
      />
    </label>
    <label className={labelClass}>
      Skills and keywords
      <input
        value={content.skills.join(", ")}
        onChange={(event) =>
          onContentChange(
            (current) => ({
              ...current,
              skills: event.target.value
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
            }),
            {
              type: "text",
              key: "skills",
              getText: (draft) => draft.content.skills.join(", "),
            },
          )
        }
        className={inputClass}
      />
    </label>
  </div>
);

const ShareEditor = ({ isDark, resumeId }) => {
  const [copied, setCopied] = useState(false);
  const shareUrl = typeof window === "undefined" ? "" : window.location.href;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* Clipboard access can be unavailable in insecure browser contexts. */
    }
  };
  return (
    <div className="space-y-5" aria-label="Resume sharing controls">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Share2 className="h-4 w-4 text-accent-500" /> Share
        </h2>
        <p
          className={`mt-1 text-xs ${isDark ? "text-zinc-400" : "text-slate-500"}`}
        >
          This editor link is only available to signed-in users.
        </p>
      </div>
      <label
        className={`block text-xs font-medium ${isDark ? "text-zinc-300" : "text-slate-700"}`}
      >
        Editor link
        <div className="mt-1 flex gap-2">
          <input
            readOnly
            value={shareUrl}
            className={`min-w-0 flex-1 rounded-md border px-3 py-2 text-sm outline-none ${isDark ? "border-zinc-800 bg-zinc-900 text-zinc-300" : "border-slate-300 bg-white text-slate-700"}`}
          />
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1 rounded-md border px-3 text-xs text-accent-500"
          >
            <Check className="h-3.5 w-3.5" /> {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </label>
      <p className={`text-xs ${isDark ? "text-zinc-500" : "text-slate-500"}`}>
        Resume ID: {resumeId}
      </p>
    </div>
  );
};

const EditList = ({
  list,
  listName,
  errors,
  fields,
  onAdd,
  onChange,
  onRemove,
  inputClass,
  labelClass,
}) => (
  <div>
    <button
      type="button"
      onClick={onAdd}
      className="inline-flex items-center gap-1 text-xs text-accent-500"
    >
      <Plus className="h-3.5 w-3.5" /> Add
    </button>
    <div className="mt-3 space-y-3">
      {list.map((item, index) => (
        <div key={index} className="rounded-md border border-zinc-800/50 p-3">
          <div className="space-y-2">
            {fields.map(([field, label]) => (
              <label key={field} className={labelClass}>
                {label}
                {field === "description" ? (
                  <textarea
                    value={item[field] || ""}
                    onChange={(event) =>
                      onChange(index, field, event.target.value)
                    }
                    rows="3"
                    className={inputClass}
                  />
                ) : (
                  <input
                    type={field.endsWith("Date") ? "month" : "text"}
                    value={item[field] || ""}
                    onChange={(event) =>
                      onChange(index, field, event.target.value)
                    }
                    className={inputClass}
                  />
                )}
              </label>
            ))}
          </div>
          {errors[`${listName}-${index}`] ||
          errors[`${listName}-dates-${index}`] ? (
            <p className="mt-2 text-xs text-rose-500">
              {errors[`${listName}-${index}`] ||
                errors[`${listName}-dates-${index}`]}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => onRemove(index)}
            className="mt-3 inline-flex items-center gap-1 text-xs text-rose-500"
          >
            <Trash2 className="h-3 w-3" /> Remove
          </button>
        </div>
      ))}
    </div>
  </div>
);

const previewSectionLabels = {
  details: "Personal details",
  summary: "Professional summary",
  experience: "Experience",
  education: "Education",
  skills: "Skillsss",
};

const HIGHLIGHT_INSET_PX = 4;

const PreviewInteractionOverlay = ({
  articleRef,
  content,
  activeSection,
  onSelect,
}) => {
  const overlayRef = useRef(null);
  const [boxes, setBoxes] = useState([]);

  useEffect(() => {
    const article = articleRef.current;
    const overlay = overlayRef.current;
    if (!article || !overlay) return undefined;
    const elements = [...article.querySelectorAll("[data-preview-section]")];
    const measure = () => {
      const origin = overlay.getBoundingClientRect();
      const scale = origin.width / overlay.offsetWidth || 1;
      const pageHeight = overlay.offsetHeight;
      setBoxes(
        elements.flatMap((element) => {
          const rect = element.getBoundingClientRect();
          const top = Math.max(
            0,
            (rect.top - origin.top) / scale - HIGHLIGHT_INSET_PX,
          );
          const bottom = Math.min(
            pageHeight,
            (rect.bottom - origin.top) / scale + HIGHLIGHT_INSET_PX,
          );
          if (bottom <= top) return [];
          return [
            {
              id: element.dataset.previewSection,
              isEmpty: element.hasAttribute("data-preview-empty"),
              top,
              left: (rect.left - origin.left) / scale - HIGHLIGHT_INSET_PX,
              width: rect.width / scale + HIGHLIGHT_INSET_PX * 2,
              height: bottom - top,
            },
          ];
        }),
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(article);
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [articleRef, content]);

  return (
    <div
      ref={overlayRef}
      className="pointer-events-none absolute inset-0"
      aria-label="Preview section navigation"
    >
      {boxes.map(({ id, isEmpty, top, left, width, height }) => (
        <button
          key={id}
          type="button"
          data-preview-target={id}
          onClick={() => onSelect(id)}
          style={{ top, left, width, height }}
          className={`pointer-events-auto absolute border text-left text-[9px] transition-opacity cursor-pointer ${isEmpty ? "border-transparent opacity-0" : activeSection === id ? "border-accent-500 bg-accent-500/10 opacity-100" : "border-accent-500/60 opacity-0 hover:opacity-100 focus-visible:opacity-100"}`}
          aria-label={`Edit ${previewSectionLabels[id]}`}
        >
          <span className="absolute right-0 top-0 bg-black px-1.5 py-0.5 font-semibold text-white">
            {previewSectionLabels[id]}
          </span>
        </button>
      ))}
    </div>
  );
};

export default ResumeEditor;
