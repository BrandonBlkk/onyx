const TRASH_URL = "/onyx/api/v1/resumes/trash";

const requestTrash = async (
  token,
  { path = "", method = "GET", ids, signal, fallbackMessage },
) => {
  const response = await fetch(`${TRASH_URL}${path}`, {
    method,
    headers: {
      ...(ids ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${token}`,
    },
    ...(ids ? { body: JSON.stringify({ ids }) } : {}),
    signal,
  });
  const data = await response.json().catch(() => ({}));

  if (signal?.aborted) {
    throw new DOMException("The request was aborted.", "AbortError");
  }

  if (!response.ok) {
    throw new Error(data.message || fallbackMessage);
  }

  return data;
};

export const fetchTrashedResumes = (token, { signal } = {}) =>
  requestTrash(token, {
    signal,
    fallbackMessage: "Unable to load trash right now.",
  });

export const moveResumesToTrash = (token, ids) =>
  requestTrash(token, {
    method: "POST",
    ids,
    fallbackMessage: "Unable to move resumes to trash right now.",
  });

export const restoreResumes = (token, ids) =>
  requestTrash(token, {
    path: "/restore",
    method: "POST",
    ids,
    fallbackMessage: "Unable to restore resumes right now.",
  });

export const deleteResumesForever = (token, ids) =>
  requestTrash(token, {
    path: "/delete",
    method: "POST",
    ids,
    fallbackMessage: "Unable to delete resumes right now.",
  });

export const emptyTrash = (token) =>
  requestTrash(token, {
    method: "DELETE",
    fallbackMessage: "Unable to empty trash right now.",
  });

export const pluralizeResumes = (count) =>
  `${count} resume${count === 1 ? "" : "s"}`;
