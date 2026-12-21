import Favorites from "../models/favoriteModel.js";
import Resumes from "../models/resumeModel.js";
import {
  validateBulkResumeIds,
  validateFavoriteState,
  validateResumeContent,
} from "../validators/resumeValidator.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const resumeSortOptions = {
  updated: { updatedAt: -1 },
  "Last Updated": { updatedAt: -1 },
  name: { title: 1 },
  Name: { title: 1 },
  created: { createdAt: -1 },
  "Recently Created": { createdAt: -1 },
};

const activeFilter = { deletedAt: null };
const trashedFilter = { deletedAt: { $ne: null } };
const withoutTimestamps = { timestamps: false };

const findOwnedIds = async (userId, ids, filter) =>
  (
    await Resumes.find({ _id: { $in: ids }, user: userId, ...filter }, "_id")
  ).map((resume) => String(resume._id));

const getResumeSort = (sortBy) =>
  resumeSortOptions[sortBy] || resumeSortOptions.updated;

const addFavoriteState = async (resumes, userId) => {
  if (!resumes.length) {
    return resumes;
  }

  const favoriteResumeIds = await Favorites.distinct("resume", {
    user: userId,
    resume: { $in: resumes.map((resume) => resume._id) },
  });
  const favoriteResumeIdSet = new Set(favoriteResumeIds.map(String));

  return resumes.map((resume) => ({
    ...resume.toObject(),
    favorite: favoriteResumeIdSet.has(String(resume._id)),
  }));
};

export const getAllResumes = async (req, res) => {
  try {
    const resumes = await Resumes.find({
      user: req.user.id,
      ...activeFilter,
    }).sort(
      getResumeSort(req.query.sort),
    );

    if (!resumes) {
      return res.status(404).json({ message: "No resumes found" });
    }

    res.status(200).json(await addFavoriteState(resumes, req.user.id));
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({ message: "Invalid resume id" });
    }

    res.status(500).json({ message: error.message });
  }
};

export const searchResumes = async (req, res) => {
  try {
    const query = req.params.query?.trim();

    if (!query) {
      return res.status(200).json([]);
    }

    const resumes = await Resumes.find({
      user: req.user.id,
      ...activeFilter,
      $or: [
        { title: { $regex: escapeRegex(query), $options: "i" } },
        { summary: { $regex: escapeRegex(query), $options: "i" } },
      ],
    }).sort(getResumeSort(req.query.sort));

    if (!resumes) {
      return res.status(404).json({ message: "No resumes found" });
    }

    res.status(200).json(await addFavoriteState(resumes, req.user.id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getSingleResume = async (req, res) => {
  try {
    const resume = await Resumes.findOne({
      _id: req.params.id,
      user: req.user.id,
      ...activeFilter,
    });

    if (!resume) {
      return res.status(404).json({ message: "Resume not found" });
    }

    res.status(200).json(resume);
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({ message: "Invalid resume id" });
    }

    res.status(500).json({ message: error.message });
  }
};

export const getResumeDetails = async (req, res) => {
  try {
    const resume = await Resumes.findOne({
      _id: req.params.id,
      user: req.user.id,
      ...activeFilter,
    });

    if (!resume) {
      return res.status(404).json({ message: "Resume not found" });
    }

    res.status(200).json(resume);
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({ message: "Invalid resume id" });
    }

    res.status(500).json({ message: error.message });
  }
};

export const toggleFavorite = async (req, res) => {
  try {
    const { value, error } = validateFavoriteState(req.body);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const shouldFavorite = value.favorite;
    const favoriteFilter = {
      user: req.user.id,
      resume: req.params.id,
    };

    if (!shouldFavorite) {
      await Favorites.deleteOne(favoriteFilter);
      return res.status(200).json({ favorite: false });
    }

    const resume = await Resumes.exists({
      _id: req.params.id,
      user: req.user.id,
      ...activeFilter,
    });

    if (!resume) {
      return res.status(404).json({ message: "Resume not found" });
    }

    const result = await Favorites.updateOne(
      favoriteFilter,
      { $setOnInsert: favoriteFilter },
      { upsert: true },
    );

    res.status(result.upsertedCount ? 201 : 200).json({ favorite: true });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({ message: "Invalid resume id" });
    }

    if (error.code === 11000) {
      return res.status(200).json({ favorite: true });
    }

    res.status(500).json({ message: error.message });
  }
};

export const createResume = async (req, res) => {
  try {
    const { title, summary, file, content } = req.body;

    if (content !== undefined) {
      const { error } = validateResumeContent(content);
      if (error) {
        return res.status(400).json({ message: error });
      }
    }

    const resume = await Resumes.create({
      user: req.user.id,
      title,
      summary,
      ...(file ? { file } : {}),
      ...(content && typeof content === "object" ? { content } : {}),
    });

    if (!resume) {
      return res.status(400).json({ message: "Resume not created" });
    }

    res.status(201).json(resume);
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }

    res.status(500).json({ message: error.message });
  }
};

export const duplicateResume = async (req, res) => {
  try {
    const source = await Resumes.findOne({
      _id: req.params.id,
      user: req.user.id,
      ...activeFilter,
    });

    if (!source) {
      return res.status(404).json({ message: "Resume not found" });
    }

    const baseTitle = `Copy of ${source.title}`;
    const takenTitles = new Set(
      await Resumes.distinct("title", {
        user: req.user.id,
        title: { $regex: `^${escapeRegex(baseTitle)}( \\(\\d+\\))?$` },
      }),
    );
    let title = baseTitle;
    for (let copyNumber = 2; takenTitles.has(title); copyNumber += 1) {
      title = `${baseTitle} (${copyNumber})`;
    }

    const resume = await Resumes.create({
      user: req.user.id,
      title,
      summary: source.summary,
      file: source.file,
      tone: source.tone,
      content: source.content ?? {},
    });

    res.status(201).json({ ...resume.toObject(), favorite: false });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({ message: "Invalid resume id" });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }

    res.status(500).json({ message: error.message });
  }
};

export const updateResume = async (req, res) => {
  try {
    if (Object.hasOwn(req.body, "content")) {
      const { error } = validateResumeContent(req.body.content);
      if (error) {
        return res.status(400).json({ message: error });
      }
    }

    const allowedFields = [
      "title",
      "summary",
      "file",
      "tone",
      "locked",
      "content",
    ];
    const updates = Object.fromEntries(
      allowedFields
        .filter((field) => Object.hasOwn(req.body, field))
        .map((field) => [field, req.body[field]]),
    );

    if (!Object.keys(updates).length) {
      return res
        .status(400)
        .json({ message: "No valid resume changes were provided" });
    }

    const resume = await Resumes.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user.id,
        ...activeFilter,
      },
      updates,
      {
        new: true,
        runValidators: true,
      },
    );

    if (!resume) {
      return res.status(404).json({ message: "Resume not found" });
    }

    res.status(200).json(resume);
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({ message: "Invalid resume id" });
    }

    res.status(500).json({ message: error.message });
  }
};

export const moveResumesToTrash = async (req, res) => {
  try {
    const { value, error } = validateBulkResumeIds(req.body);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const ownedResumes = await Resumes.find(
      { _id: { $in: value.ids }, user: req.user.id, ...activeFilter },
      "_id locked",
    );
    const lockedIds = ownedResumes
      .filter((resume) => resume.locked)
      .map((resume) => String(resume._id));
    let trashedIds = ownedResumes
      .filter((resume) => !resume.locked)
      .map((resume) => String(resume._id));
    const foundIds = new Set(ownedResumes.map((resume) => String(resume._id)));

    if (trashedIds.length) {
      const { modifiedCount } = await Resumes.updateMany(
        {
          _id: { $in: trashedIds },
          user: req.user.id,
          locked: { $ne: true },
          ...activeFilter,
        },
        { deletedAt: new Date() },
        withoutTimestamps,
      );

      if (modifiedCount !== trashedIds.length) {
        const keptIds = new Set(
          await findOwnedIds(req.user.id, trashedIds, activeFilter),
        );
        lockedIds.push(...trashedIds.filter((id) => keptIds.has(id)));
        trashedIds = trashedIds.filter((id) => !keptIds.has(id));
      }
    }

    res.status(200).json({
      trashedIds,
      lockedIds,
      notFoundIds: value.ids.filter((id) => !foundIds.has(id)),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteResume = async (req, res) => {
  try {
    const resume = await Resumes.findOne({
      _id: req.params.id,
      ...activeFilter,
    });

    if (!resume) {
      return res.status(404).json({ message: "Resume not found" });
    }

    if (String(resume.user) !== String(req.user.id)) {
      return res
        .status(403)
        .json({ message: "You can only delete your own resume" });
    }

    if (resume.locked) {
      return res
        .status(409)
        .json({ message: "Unlock this resume before moving it to trash." });
    }

    resume.deletedAt = new Date();
    await resume.save(withoutTimestamps);

    res.status(200).json(resume);
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({ message: "Invalid resume id" });
    }

    res.status(500).json({ message: error.message });
  }
};

export const getTrashedResumes = async (req, res) => {
  try {
    const resumes = await Resumes.find({
      user: req.user.id,
      ...trashedFilter,
    }).sort({ deletedAt: -1 });

    res.status(200).json(resumes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const restoreResumes = async (req, res) => {
  try {
    const { value, error } = validateBulkResumeIds(req.body);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const restoredIds = await findOwnedIds(
      req.user.id,
      value.ids,
      trashedFilter,
    );

    if (restoredIds.length) {
      await Resumes.updateMany(
        { _id: { $in: restoredIds }, user: req.user.id, ...trashedFilter },
        { deletedAt: null },
        withoutTimestamps,
      );
    }

    const restoredIdSet = new Set(restoredIds);
    res.status(200).json({
      restoredIds,
      notFoundIds: value.ids.filter((id) => !restoredIdSet.has(id)),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteTrashedForever = async (userId, ids) => {
  if (!ids.length) {
    return;
  }

  await Resumes.deleteMany({
    _id: { $in: ids },
    user: userId,
    ...trashedFilter,
  });
  await Favorites.deleteMany({ user: userId, resume: { $in: ids } });
};

export const deleteResumesForever = async (req, res) => {
  try {
    const { value, error } = validateBulkResumeIds(req.body);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const deletedIds = await findOwnedIds(
      req.user.id,
      value.ids,
      trashedFilter,
    );
    await deleteTrashedForever(req.user.id, deletedIds);

    const deletedIdSet = new Set(deletedIds);
    res.status(200).json({
      deletedIds,
      notFoundIds: value.ids.filter((id) => !deletedIdSet.has(id)),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const emptyTrash = async (req, res) => {
  try {
    const deletedIds = (
      await Resumes.find({ user: req.user.id, ...trashedFilter }, "_id")
    ).map((resume) => String(resume._id));
    await deleteTrashedForever(req.user.id, deletedIds);

    res.status(200).json({ deletedIds });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
