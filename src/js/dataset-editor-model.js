import projects from '../data/project.json' with { type: 'json' }
import education from '../data/education.json' with { type: 'json' }
import experience from '../data/experience.json' with { type: 'json' }
import skills from '../data/skill.json' with { type: 'json' }
import recommendations from '../data/recommendation.json' with { type: 'json' }
import summaries from '../data/summary.json' with { type: 'json' }
import certifications from '../data/certification.json' with { type: 'json' }
import organizations from '../data/organization.json' with { type: 'json' }
import positions from '../data/position.json' with { type: 'json' }
import responsibilities from '../data/responsibility.json' with { type: 'json' }
import outcomes from '../data/outcome.json' with { type: 'json' }
import technologies from '../data/technology.json' with { type: 'json' }
import training from '../data/training.json' with { type: 'json' }
import interests from '../data/interest.json' with { type: 'json' }
import qualifications from '../data/qualification.json' with { type: 'json' }
import { langLevel, languages } from './common.js'

const sourceData = {
  project: projects.data,
  education: education.data,
  experience: experience.data,
  skill: skills.data,
  recommendation: recommendations.data,
  summary: summaries.data,
  certification: certifications.data,
  training: training.data,
  interest: interests.data,
  qualification: qualifications.data,
  organization: organizations.data,
  position: positions.data,
  responsibility: responsibilities.data,
  outcome: outcomes.data,
  technology: technologies.data
}

const localized = value => {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  return value.en ?? Object.values(value).find(item => typeof item === 'string') ?? ''
}

const recordsById = Object.fromEntries(
  Object.entries(sourceData).map(([section, records]) => [
    section,
    new Map(records.map(record => [record.id, record]))
  ])
)

const recordLabel = (section, record) => {
  if (section === 'personalInfo') {
    const value = localized(record.value)
    return value ? `${record.type}: ${value}` : record.type
  }

  if (section === 'experience') {
    const position = localized(recordsById.position.get(record.positionId)?.name)
    const organization = localized(recordsById.organization.get(record.organizationId)?.name)
    return [position, organization].filter(Boolean).join(' — ')
  }

  const parts = []
  if (record.name) parts.push(localized(record.name))
  if (record.qualificationId) {
    parts.push(localized(recordsById.qualification.get(record.qualificationId)?.name))
  }
  if (record.positionId) {
    parts.push(localized(recordsById.position.get(record.positionId)?.name))
  }
  if (record.organizationId) {
    parts.push(localized(recordsById.organization.get(record.organizationId)?.name))
  }
  return parts.filter(Boolean).join(' — ')
}

const idOptions = section => sourceData[section].map(record => ({
  value: record.id,
  label: `${recordLabel(section, record) || section} (ID ${record.id})`
}))

const languageOptions = Object.entries(languages).map(([code, language]) => ({
  value: code,
  label: `${code.toUpperCase()} — ${language.name}`
}))

const languageLevelOptions = Object.entries(langLevel).map(([level, details]) => ({
  value: level,
  label: `${level} — ${details.name}`
}))

export const datasetSectionDefinitions = {
  project: { label: 'Projects', kind: 'ids', options: idOptions('project') },
  education: { label: 'Education', kind: 'ids', options: idOptions('education') },
  experience: {
    label: 'Experience',
    kind: 'experience',
    options: idOptions('experience'),
    responsibilities: idOptions('responsibility'),
    outcome: { label: 'Outcome', optional: true, options: idOptions('outcome') },
    technologies: idOptions('technology')
  },
  skill: { label: 'Skills', kind: 'ids', options: idOptions('skill') },
  recommendation: { label: 'Recommendations', kind: 'ids', options: idOptions('recommendation') },
  summaryId: { label: 'Summary', kind: 'id', reference: 'summary', options: idOptions('summary') },
  certification: { label: 'Certifications', kind: 'ids', options: idOptions('certification') },
  language: {
    label: 'Languages',
    kind: 'languages',
    codes: languageOptions,
    levels: languageLevelOptions
  },
  training: { label: 'Training', kind: 'ids', options: idOptions('training') },
  interest: { label: 'Interests', kind: 'ids', options: idOptions('interest') },
  qualification: { label: 'Qualifications', kind: 'ids', options: idOptions('qualification') }
}

export const datasetTemplateOptions = [
  { value: 'portfolio', label: 'Portfolio (portfolio.ejs)' },
  { value: 'print-resume', label: 'Print resume (print-resume.ejs)' },
  { value: 'full-resume', label: 'Full resume (full-resume.ejs)' }
]

const validateIds = (values, validValues, label) => {
  if (!Array.isArray(values)) throw new Error(`${label} must be an array.`)
  const selected = new Set()
  for (const value of values) {
    if (!Number.isSafeInteger(value) || !validValues.has(value)) {
      throw new Error(`${label} contains an unknown ID: ${value}.`)
    }
    if (selected.has(value)) throw new Error(`${label} contains a duplicate ID: ${value}.`)
    selected.add(value)
  }
}

export const validateDataset = dataset => {
  if (!dataset || typeof dataset !== 'object' || Array.isArray(dataset)) {
    throw new Error('The dataset must be a JSON object.')
  }

  for (const section of Object.keys(dataset)) {
    if (section === 'name' || section === 'template') continue
    if (!Object.hasOwn(datasetSectionDefinitions, section)) {
      throw new Error(`Unknown dataset section: ${section}.`)
    }
  }

  if (Object.hasOwn(dataset, 'name') &&
    (typeof dataset.name !== 'string' || !dataset.name.trim())) {
    throw new Error('Dataset name must be a non-empty string.')
  }

  if (Object.hasOwn(dataset, 'template') &&
    !datasetTemplateOptions.some(option => option.value === dataset.template)) {
    throw new Error(`Unknown dataset template: ${dataset.template}.`)
  }

  for (const [section, definition] of Object.entries(datasetSectionDefinitions)) {
    const values = dataset[section]
    if (definition.kind === 'id') {
      if (!Number.isSafeInteger(values) || !recordsById[definition.reference].has(values)) {
        throw new Error(`Dataset ${section} must reference a valid ${definition.reference} ID.`)
      }
      continue
    }
    if (!Array.isArray(values)) throw new Error(`Dataset section ${section} must be an array.`)

    if (definition.kind === 'ids') {
      validateIds(values, new Set(sourceData[section].map(record => record.id)), section)
      continue
    }

    if (definition.kind === 'experience') {
      const experienceIds = new Set()
      values.forEach((item, index) => {
        const label = `experience[${index + 1}]`
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          throw new Error(`${label} must be an object.`)
        }
        const extraFields = Object.keys(item).filter(key =>
          !['experienceId', 'responsibility'].includes(key))
        if (extraFields.length) throw new Error(`${label} has unsupported fields: ${extraFields.join(', ')}.`)
        if (!Number.isSafeInteger(item.experienceId) ||
          !recordsById.experience.has(item.experienceId)) {
          throw new Error(`${label} has an unknown experience ID: ${item.experienceId}.`)
        }
        if (experienceIds.has(item.experienceId)) {
          throw new Error(`${label} repeats experience ID ${item.experienceId}.`)
        }
        experienceIds.add(item.experienceId)
        if (!Array.isArray(item.responsibility)) throw new Error(`${label}.responsibility must be an array.`)
        const responsibilityIds = new Set()
        item.responsibility.forEach((responsibility, responsibilityIndex) => {
          const responsibilityLabel = `${label}.responsibility[${responsibilityIndex + 1}]`
          if (!responsibility || typeof responsibility !== 'object' || Array.isArray(responsibility)) {
            throw new Error(`${responsibilityLabel} must be an object.`)
          }
          const unsupported = Object.keys(responsibility).filter(key =>
            !['responsibilityId', 'outcomeId', 'technologyId'].includes(key))
          if (unsupported.length) {
            throw new Error(`${responsibilityLabel} has unsupported fields: ${unsupported.join(', ')}.`)
          }
          if (!Number.isSafeInteger(responsibility.responsibilityId) ||
            !recordsById.responsibility.has(responsibility.responsibilityId)) {
            throw new Error(
              `${responsibilityLabel} has an unknown responsibility ID: ${responsibility.responsibilityId}.`
            )
          }
          if (responsibilityIds.has(responsibility.responsibilityId)) {
            throw new Error(`${responsibilityLabel} repeats responsibility ID ${responsibility.responsibilityId}.`)
          }
          responsibilityIds.add(responsibility.responsibilityId)
          if (!datasetSectionDefinitions.experience.outcome.optional &&
            !Object.hasOwn(responsibility, 'outcomeId')) {
            throw new Error(`${responsibilityLabel} is missing the required outcome ID.`)
          }
          if (Object.hasOwn(responsibility, 'outcomeId') &&
            (!Number.isSafeInteger(responsibility.outcomeId) ||
              !recordsById.outcome.has(responsibility.outcomeId))) {
            throw new Error(`${responsibilityLabel} has an unknown outcome ID: ${responsibility.outcomeId}.`)
          }
          validateIds(responsibility.technologyId, new Set(sourceData.technology.map(record => record.id)),
            `${responsibilityLabel}.technologyId`)
        })
      })
      continue
    }

    const codes = new Set()
    values.forEach((item, index) => {
      const label = `language[${index + 1}]`
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error(`${label} must be an object.`)
      }
      const extraFields = Object.keys(item).filter(key => !['code', 'level'].includes(key))
      if (extraFields.length) throw new Error(`${label} has unsupported fields: ${extraFields.join(', ')}.`)
      if (!Object.hasOwn(languages, item.code)) {
        throw new Error(`${label} has an unknown language code: ${item.code}.`)
      }
      if (!Object.hasOwn(langLevel, item.level)) {
        throw new Error(`${label} has an unknown language level: ${item.level}.`)
      }
      if (codes.has(item.code)) throw new Error(`${label} repeats language code ${item.code}.`)
      codes.add(item.code)
    })
  }
}
