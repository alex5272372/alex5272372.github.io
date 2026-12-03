import projects from './data/project.json' with { type: 'json' }
import education from './data/education.json' with { type: 'json' }
import experience from './data/experience.json' with { type: 'json' }
import skills from './data/skill.json' with { type: 'json' }
import recommendations from './data/recommendation.json' with { type: 'json' }
import summary from './data/summary.json' with { type: 'json' }
import personalInfo from './data/personalInfo.json' with { type: 'json' }
import certifications from './data/certification.json' with { type: 'json' }
import organizations from './data/organization.json' with { type: 'json' }
import positions from './data/position.json' with { type: 'json' }
import responsibilities from './data/responsibility.json' with { type: 'json' }
import technologies from './data/technology.json' with { type: 'json' }
import languages from './data/language.json' with { type: 'json' }
import training from './data/training.json' with { type: 'json' }
import interests from './data/interest.json' with { type: 'json' }
import qualifications from './data/qualification.json' with { type: 'json' }
import portfolio from './datasets/portfolio.json' with { type: 'json' }
import printResume from './datasets/print-resume.json' with { type: 'json' }
import { locales, messages, pagePath } from './translations.js'

const collections = {
  project: projects, education, experience, skill: skills, recommendation: recommendations,
  summary, personalInfo, certification: certifications, language: languages, training,
  interest: interests, qualification: qualifications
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
      const id = section === 'language' ? record.code : record.id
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

export function resolveReferences(records, referenceRecords, referenceName, section, { optional = false, multiple = false } = {}) {
  const referencesById = new Map()
  for (const reference of referenceRecords) {
    if (reference.id === undefined || referencesById.has(reference.id)) {
      throw new Error(`Missing or duplicate identifier in ${referenceName}: ${reference.id}`)
    }
    referencesById.set(reference.id, reference)
  }

  const idField = `${referenceName}Id`
  return records.map(record => {
    if (optional && !Object.hasOwn(record, idField)) return record
    const ids = multiple ? record[idField] : [record[idField]]
    if (!Array.isArray(ids)) {
      throw new Error(`Expected ${idField} array in ${section} ${record.id}`)
    }
    const resolved = ids.map(id => {
      if (!referencesById.has(id)) {
        throw new Error(`Unknown ${referenceName} identifier in ${section} ${record.id}: ${id}`)
      }
      return referencesById.get(id)
    })
    return { ...record, [referenceName]: multiple ? resolved : resolved[0] }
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
    education: resolveReferences(
      resolveReferences(education, organizations, 'organization', 'education'),
      qualifications, 'qualification', 'education'
    ),
    experience: resolveReferences(
      resolveReferences(
        resolveReferences(
          resolveReferences(experience, organizations, 'organization', 'experience'),
          positions, 'position', 'experience'
        ),
        responsibilities, 'responsibility', 'experience', { multiple: true }
      ),
      technologies, 'technology', 'experience', { multiple: true }
    ),
    recommendation: resolveReferences(recommendations, positions, 'position', 'recommendation'),
    certification: resolveReferences(
      resolveReferences(certifications, organizations, 'organization', 'certification'),
      qualifications, 'qualification', 'certification'
    ),
    training: resolveReferences(
      resolveReferences(training, organizations, 'organization', 'training', { optional: true }),
      qualifications, 'qualification', 'training'
    )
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

  const {
    project, skill, recommendation, certification, language: selectedLanguages,
    interest, qualification, ...remaining
  } = localize(selected, language)

  return {
    language, locales, text: messages[language], pagePath, formatDate,
    ...remaining, projects: project, skills: skill, recommendations: recommendation,
    certifications: certification, languages: selectedLanguages, interests: interest,
    qualifications: qualification
  }
}
