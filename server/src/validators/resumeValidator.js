const validateFavoriteState = (input = {}) => {
    const { favorite } = input ?? {}

    if (typeof favorite !== 'boolean') {
        return { error: 'Favorite state is required' }
    }

    return { value: { favorite } }
}

const hasOnlyStrings = (value, fields) => value && typeof value === 'object' && !Array.isArray(value) && fields.every((field) => value[field] === undefined || typeof value[field] === 'string')

const validateResumeContent = (content) => {
    if (!content || typeof content !== 'object' || Array.isArray(content)) {
        return { error: 'Resume content must be an object' }
    }

    if (content.personal !== undefined && !hasOnlyStrings(content.personal, ['fullName', 'email', 'phone', 'location', 'website'])) {
        return { error: 'Personal details contain an invalid value' }
    }

    for (const field of ['headline', 'summary']) {
        if (content[field] !== undefined && typeof content[field] !== 'string') {
            return { error: `${field} must be text` }
        }
    }

    const listDefinitions = {
        experience: ['role', 'company', 'startDate', 'endDate', 'description'],
        education: ['school', 'degree', 'startDate', 'endDate'],
    }
    for (const [listName, fields] of Object.entries(listDefinitions)) {
        if (content[listName] !== undefined && (!Array.isArray(content[listName]) || !content[listName].every((item) => hasOnlyStrings(item, fields)))) {
            return { error: `${listName} contains an invalid entry` }
        }
    }

    if (content.skills !== undefined && (!Array.isArray(content.skills) || !content.skills.every((skill) => typeof skill === 'string'))) {
        return { error: 'Skills contain an invalid value' }
    }

    return { value: content }
}

export { validateFavoriteState, validateResumeContent }
