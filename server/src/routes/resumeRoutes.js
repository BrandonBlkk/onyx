import express from 'express'
import {
    bulkDeleteResumes,
    createResume,
    deleteResume,
    duplicateResume,
    getAllResumes,
    getResumeDetails,
    searchResumes,
    toggleFavorite,
    updateResume,
} from '../controllers/resumeController.js'
import authMiddleware from '../middlewares/authMiddleware.js'

const router = express.Router();

router.post('/', authMiddleware, createResume)
router.post('/bulk-delete', authMiddleware, bulkDeleteResumes)
router.post('/:id/favorite', authMiddleware, toggleFavorite)
router.post('/:id/duplicate', authMiddleware, duplicateResume)
router.get('/', authMiddleware, getAllResumes)
router.get('/search/:query', authMiddleware, searchResumes)
router.get('/:id', authMiddleware, getResumeDetails)
router.put('/:id', authMiddleware, updateResume)
router.delete('/:id', authMiddleware, deleteResume)

export default router
