export const emptyContent = () => ({
  personal: { fullName: '', email: '', phone: '', location: '', website: '' },
  headline: '', summary: '', experience: [], education: [], skills: [],
})

export const normaliseContent = (content = {}) => ({
  ...emptyContent(), ...content,
  personal: { ...emptyContent().personal, ...(content.personal || {}) },
  experience: Array.isArray(content.experience) ? content.experience : [],
  education: Array.isArray(content.education) ? content.education : [],
  skills: Array.isArray(content.skills) ? content.skills : [],
})

export const contentFromResume = (resume = {}, fallbackName = '') => {
  const stored = resume.content || {}
  return normaliseContent({
    ...stored,
    summary: typeof stored.summary === 'string' ? stored.summary : resume.summary || '',
    personal: { ...stored.personal, fullName: stored.personal?.fullName || fallbackName || '' },
  })
}
