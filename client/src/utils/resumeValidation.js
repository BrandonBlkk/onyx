const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phonePattern = /^[+()\d][\d\s().-]{5,}$/

const isValidUrl = (value) => {
  try {
    const url = new URL(value.includes('://') ? value : `https://${value}`)
    return Boolean(url.hostname)
  } catch {
    return false
  }
}

const dateError = (item, label, index) => {
  if (!item.startDate || !item.endDate) return null
  if (item.endDate < item.startDate) return `${label} ${index + 1} ends before it starts.`
  return null
}

export const validateResumeDraft = ({ title, content }) => {
  const errors = {}
  const personal = content.personal || {}

  if (!title.trim()) errors.title = 'A resume title is required.'
  if (personal.email && !emailPattern.test(personal.email.trim())) errors.email = 'Enter a valid email address.'
  if (personal.phone && !phonePattern.test(personal.phone.trim())) errors.phone = 'Enter a valid phone number.'
  if (personal.website && !isValidUrl(personal.website.trim())) errors.website = 'Enter a valid website URL.'

  ;['experience', 'education'].forEach((listName) => {
    const label = listName === 'experience' ? 'Experience' : 'Education'
    ;(content[listName] || []).forEach((item, index) => {
      const empty = Object.values(item).every((value) => !String(value || '').trim())
      if (empty) errors[`${listName}-${index}`] = `${label} ${index + 1} is empty.`
      const error = dateError(item, label, index)
      if (error) errors[`${listName}-dates-${index}`] = error
    })
  })

  const normalizedSkills = (content.skills || []).map((skill) => skill.trim().toLocaleLowerCase())
  if (new Set(normalizedSkills).size !== normalizedSkills.length) errors.skills = 'Remove duplicate skills.'

  return errors
}
