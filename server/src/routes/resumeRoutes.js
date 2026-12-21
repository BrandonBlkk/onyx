import express from 'express'
import {
    createResume,
    deleteResume,
    deleteResumesForever,
    duplicateResume,
    emptyTrash,
    getAllResumes,
    getResumeDetails,
    getTrashedResumes,
    moveResumesToTrash,
    restoreResumes,
    searchResumes,
    toggleFavorite,
    updateResume,
} from '../controllers/resumeController.js'
import authMiddleware from '../middlewares/authMiddleware.js'

const router = express.Router();

router.post('/', authMiddleware, createResume)
router.get('/trash', authMiddleware, getTrashedResumes)
router.post('/trash', authMiddleware, moveResumesToTrash)
router.post('/trash/restore', authMiddleware, restoreResumes)
router.post('/trash/delete', authMiddleware, deleteResumesForever)
router.delete('/trash', authMiddleware, emptyTrash)
router.post('/:id/favorite', authMiddleware, toggleFavorite)
router.post('/:id/duplicate', authMiddleware, duplicateResume)
router.get('/', authMiddleware, getAllResumes)
router.get('/search/:query', authMiddleware, searchResumes)
router.get('/:id', authMiddleware, getResumeDetails)
router.put('/:id', authMiddleware, updateResume)
router.delete('/:id', authMiddleware, deleteResume)

export default router
