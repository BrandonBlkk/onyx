import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import Sidebar from "../../components/dashboard/sidebar/Sidebar";
import ResumeCardSkeleton from "../../components/dashboard/resumes/ResumeCardSkeleton";
import SectionHeader from "../../components/dashboard/resumes/SectionHeader";
import TrashResumeCard from "../../components/dashboard/resumes/TrashResumeCard";
import MoveToTrashDialog from "../../components/dashboard/resumes/MoveToTrashDialog";
import PageContentTransition from "../../components/ui/PageContentTransition";
import { pageNoiseClass } from "../../components/dashboard/resumes/resumeStyles";
import { useAuth } from "../../context/useAuth";
import { useTheme } from "../../context/ThemeContext";
import { useUserPreferences } from "../../hooks/useUserPreferences";
import { contentFromResume } from "../../utils/resumeContent";
import {
  deleteResumesForever,
  emptyTrash,
  fetchTrashedResumes,
  pluralizeResumes,
  restoreResumes,
} from "../../utils/resumeTrash";

const skeletonItems = [
  "trash-skeleton-1",
  "trash-skeleton-2",
  "trash-skeleton-3",
];

const formatTrashedAt = (timestamp) =>
  `Moved to trash on ${new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp))}`;

const formatTrashItem = (resume, user) => ({
  id: resume._id,
  title: resume.title || "Untitled Resume",
  tone: resume.tone || "",
  trashed: formatTrashedAt(resume.deletedAt),
  content: contentFromResume(resume, user?.fullname),
});

const Trash = () => {
  const { isDark } = useTheme();
  const { token, user } = useAuth();
  const { preferences } = useUserPreferences(token);
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(token));
  const [loadError, setLoadError] = useState("");
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!token) {
      return undefined;
    }

    const controller = new AbortController();

    fetchTrashedResumes(token, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) {
          return;
        }
        if (!Array.isArray(data)) {
          throw new Error("Unable to load trash right now.");
        }
        setItems(data.map((resume) => formatTrashItem(resume, user)));
        setLoadError("");
      })
      .catch((error) => {
        if (!controller.signal.aborted && error.name !== "AbortError") {
          setLoadError(error.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [token, user]);

  const setBusy = (ids, isBusy) => {
    setBusyIds((current) => {
      const next = new Set(current);
      ids.forEach((id) => (isBusy ? next.add(id) : next.delete(id)));
      return next;
    });
  };

  const removeItems = (ids) => {
    const removed = new Set(ids);
    setItems((current) => current.filter((item) => !removed.has(item.id)));
  };

  const handleRestore = async (item) => {
    setBusy([item.id], true);

    try {
      const { restoredIds, notFoundIds } = await restoreResumes(token, [
        item.id,
      ]);
      removeItems([...restoredIds, ...notFoundIds]);

      if (restoredIds.length) {
        toast.success(`"${item.title}" restored.`, {
          action: {
            label: "View",
            onClick: () => navigate("/dashboard/resumes"),
          },
        });
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy([item.id], false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || isDeleting) {
      return;
    }

    const ids = pendingDelete.items.map((item) => item.id);
    setIsDeleting(true);
    setBusy(ids, true);

    try {
      const { deletedIds, notFoundIds = [] } = pendingDelete.isEmptyingTrash
        ? await emptyTrash(token)
        : await deleteResumesForever(token, ids);
      removeItems([...deletedIds, ...notFoundIds]);
      toast.success(
        pendingDelete.isEmptyingTrash
          ? "Trash emptied."
          : `${pluralizeResumes(deletedIds.length)} deleted forever.`,
      );
      setPendingDelete(null);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(ids, false);
      setIsDeleting(false);
    }
  };

  const deleteCount = pendingDelete?.items.length ?? 0;
  const listMessage =
    loadError ||
    (!items.length
      ? "Trash is empty. Resumes you move to trash appear here."
      : "");

  return (
    <div
      className={`relative min-h-screen overflow-hidden transition-colors duration-500 ${pageNoiseClass} ${
        isDark ? "bg-zinc-950 text-zinc-100" : "bg-[#f5f7fb] text-slate-950"
      }`}
    >
      <div
        className={`pointer-events-none absolute left-1/2 top-24 h-72 w-72 -translate-x-1/2 rounded-full blur-[120px] ${
          isDark ? "bg-accent-500/10" : "bg-accent-500/12"
        }`}
      />

      <div className="relative z-10 min-h-screen">
        <Sidebar isDark={isDark} />

        <PageContentTransition className="overflow-x-hidden lg:ml-65 p-3">
          <section className="mx-auto pb-6">
            <div className="flex flex-wrap items-end justify-between gap-x-3">
              <SectionHeader
                isDark={isDark}
                eyebrow="Trash"
                title="Restore resumes or delete them forever."
              />
              {!isLoading && items.length ? (
                <button
                  type="button"
                  onClick={() =>
                    setPendingDelete({ items, isEmptyingTrash: true })
                  }
                  disabled={isDeleting}
                  className="mb-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-red-500/40 px-3 py-1.5 text-xs font-medium text-red-500 transition-colors cursor-pointer select-none hover:border-red-500 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Empty trash
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
              {isLoading ? (
                skeletonItems.map((item) => (
                  <ResumeCardSkeleton
                    key={item}
                    isDark={isDark}
                    viewMode="grid"
                  />
                ))
              ) : listMessage ? (
                <div className="flex min-h-67.5 w-full items-center justify-center md:col-span-3 xl:col-span-5">
                  <p className="px-4 py-6 text-center text-xs text-zinc-400">
                    {listMessage}
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <TrashResumeCard
                    key={item.id}
                    item={item}
                    isDark={isDark}
                    pageSize={preferences.pageSize}
                    isBusy={busyIds.has(item.id)}
                    onRestore={handleRestore}
                    onDelete={() =>
                      setPendingDelete({
                        items: [item],
                        isEmptyingTrash: false,
                      })
                    }
                  />
                ))
              )}
            </div>
          </section>
        </PageContentTransition>
      </div>

      <AnimatePresence>
        {pendingDelete ? (
          <MoveToTrashDialog
            isDark={isDark}
            resumes={pendingDelete.items}
            isSubmitting={isDeleting}
            title={
              pendingDelete.isEmptyingTrash
                ? "Empty trash?"
                : `Delete ${pluralizeResumes(deleteCount)} forever?`
            }
            description={`${deleteCount === 1 ? "This resume" : `All ${deleteCount} resumes`} will be permanently deleted. This can't be undone.`}
            confirmLabel={
              pendingDelete.isEmptyingTrash ? "Empty trash" : "Delete forever"
            }
            pendingLabel="Deleting…"
            onCancel={() => setPendingDelete(null)}
            onConfirm={handleConfirmDelete}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
};

export default Trash;
