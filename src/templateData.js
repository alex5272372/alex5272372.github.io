import projects from './data/projects.json' with { type: 'json' }
import education from './data/education.json' with { type: 'json' }
import experience from './data/experience.json' with { type: 'json' }
import skills from './data/skills.json' with { type: 'json' }
import recommendations from './data/recommendations.json' with { type: 'json' }
import summary from './data/summary.json' with { type: 'json' }
import personalInfo from './data/personalInfo.json' with { type: 'json' }
import certifications from './data/certifications.json' with { type: 'json' }
import organizations from './data/organizations.json' with { type: 'json' }
import languages from './data/languages.json' with { type: 'json' }
import training from './data/training.json' with { type: 'json' }
import interests from './data/interests.json' with { type: 'json' }
import specializations from './data/specializations.json' with { type: 'json' }
import portfolio from './datasets/portfolio.json' with { type: 'json' }
import printResume from './datasets/print-resume.json' with { type: 'json' }
import { locales, messages, pagePath } from './translations.js'

const collections = {
  projects, education, experience, skills, recommendations, summary, personalInfo,
  certifications, languages, training, interests, specializations
}
const datasets = { portfolio, 'print-resume': printResume }

export function resolveDataset(dataset, sources) {
  for (const section of Object.keys(dataset)) {
    if (!Object.hasOwn(sources, section)) throw new Error(`Unknown dataset section: ${section}`)
  }

  return Object.fromEntries(Object.entries(sources).map(([section, records]) => {
    const identifiers = dataset[section]
    if (!Array.isArray(identifiers)) throw new Error(`Missing identifier array for dataset section: ${section}`)

    const recordsById = new Map()
    for (const record of records) {
      const id = section === 'languages' ? record.code : record.id
      if (id === undefined || recordsById.has(id)) throw new Error(`Missing or duplicate identifier in ${section}: ${id}`)
      recordsById.set(id, record)
    }

    const selected = new Set()
    const items = identifiers.map(id => {
      if (selected.has(id)) throw new Error(`Duplicate identifier in dataset section ${section}: ${id}`)
      if (!recordsById.has(id)) throw new Error(`Unknown identifier in dataset section ${section}: ${id}`)
      selected.add(id)
      return recordsById.get(id)
    })
    return [section, items]
  }))
}

export function resolveOrganizations(records, organizationRecords, section) {
  const organizationsById = new Map()
  for (const organization of organizationRecords) {
    if (organization.id === undefined || organizationsById.has(organization.id)) {
      throw new Error(`Missing or duplicate identifier in organizations: ${organization.id}`)
    }
    organizationsById.set(organization.id, organization)
  }

  return records.map(record => {
    if (section === 'training' && !Object.hasOwn(record, 'organization')) return record
    if (!organizationsById.has(record.organization)) {
      throw new Error(`Unknown organization identifier in ${section} ${record.id}: ${record.organization}`)
    }
    return { ...record, organization: organizationsById.get(record.organization) }
  })
}

const localize = (value, language) => {
  if (Array.isArray(value)) return value.map(item => localize(item, language))
  if (value && typeof value === 'object') {
    if (Object.hasOwn(value, 'en')) {
      if (!Object.hasOwn(value, language)) throw new Error(`Missing ${language} translation`)
      return value[language]
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localize(item, language)]))
  }
  return value
}

export default function templateData(language = 'en', datasetName = 'portfolio') {
  if (!Object.hasOwn(locales, language)) throw new Error(`Unsupported language: ${language}`)
  if (!Object.hasOwn(datasets, datasetName)) throw new Error(`Unknown dataset: ${datasetName}`)

  const selected = resolveDataset(datasets[datasetName], {
    ...collections,
    education: resolveOrganizations(education, organizations, 'education'),
    experience: resolveOrganizations(experience, organizations, 'experience'),
    certifications: resolveOrganizations(certifications, organizations, 'certification'),
    training: resolveOrganizations(training, organizations, 'training')
  })
  const formatDate = value => {
    if (!value) return ''

    const [year, month, day] = value.split('-').map(Number)
    const options = day === 1
      ? { month: 'long', year: 'numeric', timeZone: 'UTC' }
      : { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }

    return new Intl.DateTimeFormat(locales[language].dateLocale, options)
      .format(new Date(Date.UTC(year, month - 1, day)))
  }

  return {
    language, locales, text: messages[language], pagePath, formatDate,
    ...localize(selected, language)
  }
}
