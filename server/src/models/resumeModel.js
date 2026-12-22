import mongoose from 'mongoose';

const resumeSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        title: {
            type: String,
            required: true,
        },
        summary: {
            type: String,
            default: '',
        },
        file: {
            type: String,
            default: '',
        },
        tone: {
            type: String,
            enum: ['Draft', 'Published'],
            default: 'Draft',
        },
        locked: {
            type: Boolean,
            default: false,
        },
        content: {
            type: mongoose.Schema.Types.Mixed,
            default: () => ({}),
        },
        deletedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        collection: 'resumes',
    }
);

const Resumes = mongoose.model('Resume', resumeSchema);

export default Resumes;
