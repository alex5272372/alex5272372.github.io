import organizations from '../data/organization.json' with { type: 'json' }
import personalInfo from '../data/personalInfo.json' with { type: 'json' }
import positions from '../data/position.json' with { type: 'json' }
import qualifications from '../data/qualification.json' with { type: 'json' }
import skills from '../data/skill.json' with { type: 'json' }

const referenceData = {
  organization: organizations.data,
  personalInfo: personalInfo.data,
  position: positions.data,
  qualification: qualifications.data,
  skill: skills.data
}

const referenceRecordsFor = referenceName => {
  if (!Object.hasOwn(referenceData, referenceName)) {
    throw new Error(`No reference data configured for: ${referenceName}`)
  }
  return referenceData[referenceName]
}

export const referenceLabel = record => {
  const name = typeof record.name === 'string'
    ? record.name
    : record.name?.en ?? Object.values(record.name ?? {}).find(value => typeof value === 'string')
      ?? (typeof record.value === 'string'
        ? record.value
        : record.value?.en ?? Object.values(record.value ?? {}).find(value => typeof value === 'string'))
      ?? ''
  const label = record.type ? `${record.type}: ${name}` : name
  return `${label} (${record.id})`
}

export const validateReferenceField = field => {
  if (typeof field.reference !== 'string' || !field.reference) {
    throw new Error(`Reference field ${field.name} must specify a reference source.`)
  }
  referenceRecordsFor(field.reference)
}

export const configureReferenceDropdown = (dropdown, field) => {
  dropdown.dataset.reference = field.reference

  const placeholder = document.createElement('option')
  placeholder.value = ''
  placeholder.textContent = 'Select...'
  dropdown.append(placeholder)

  for (const record of referenceRecordsFor(field.reference)) {
    const option = document.createElement('option')
    option.value = String(record.id)
    option.textContent = referenceLabel(record)
    dropdown.append(option)
  }
}

export const readReferenceDropdown = (dropdown, recordIndex, fieldName, optional = false) => {
  if (optional && !dropdown.value) return undefined

  const reference = referenceRecordsFor(dropdown.dataset.reference)
    .find(record => String(record.id) === dropdown.value)
  if (!reference) {
    throw new Error(`Record ${recordIndex + 1}, ${fieldName}: select a valid reference.`)
  }
  return reference.id
}
