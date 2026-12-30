import { readdirSync, readFileSync } from 'node:fs'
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
import outcomes from './data/outcome.json' with { type: 'json' }
import technologies from './data/technology.json' with { type: 'json' }
import training from './data/training.json' with { type: 'json' }
import interests from './data/interest.json' with { type: 'json' }
import qualifications from './data/qualification.json' with { type: 'json' }
import { datasetTemplateOptions, validateDataset } from './js/dataset-editor-model.js'
import { langLevel, languages } from './js/common.js'
import { messages, pagePath } from './translations.js'

const collections = {
  project: projects.data, education: education.data, experience: experience.data,
  skill: skills.data, recommendation: recommendations.data, summary: summary.data,
  certification: certifications.data, training: training.data,
  interest: interests.data, qualification: qualifications.data
}
const datasetDirectory = new URL('./dataset/', import.meta.url)
const datasetTemplateNames = new Set(datasetTemplateOptions.map(option => option.value))
const reservedPageNames = new Set(['index', 'data-editor', 'dataset-editor'])

export const datasets = Object.fromEntries(
  readdirSync(datasetDirectory)
    .filter(file => file.endsWith('.json'))
    .sort()
    .map(file => {
      const name = file.slice(0, -'.json'.length)
      if (reservedPageNames.has(name)) {
        throw new Error(`Dataset file name conflicts with a generated page: ${name}.`)
      }

      const dataset = JSON.parse(readFileSync(new URL(file, datasetDirectory), 'utf8'))
      if (!dataset || typeof dataset !== 'object' || Array.isArray(dataset)) {
        throw new Error(`Dataset ${name} must be a JSON object.`)
      }
      if (!datasetTemplateNames.has(dataset.template)) {
        throw new Error(`Dataset ${name} has an unknown template: ${dataset.template}.`)
      }
      validateDataset(dataset)
      return [name, dataset]
    })
)

const generatedPagePaths = new Set([
  ...Object.keys(languages).map(language => pagePath('index', language)),
  'data-editor.html',
  'dataset-editor.html'
])
for (const name of Object.keys(datasets)) {
  for (const language of Object.keys(languages)) {
    const outputPath = pagePath(name, language)
    if (generatedPagePaths.has(outputPath)) {
      throw new Error(`Dataset ${name} conflicts with another generated page: ${outputPath}.`)
    }
    generatedPagePaths.add(outputPath)
  }
}

export function resolveDataset(dataset, sources) {
  for (const section of Object.keys(dataset)) {
    if (section === 'name' || section === 'template') continue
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
    const selectionField = section === 'experience' ? 'experienceId' : section === 'language' ? 'code' : null
    const items = identifiers.map(identifier => {
      if (selectionField && (!identifier || typeof identifier !== 'object' || Array.isArray(identifier))) {
        throw new Error(`Expected ${section} object in dataset section`)
      }
      const id = selectionField ? identifier[selectionField] : identifier
      if (selected.has(id)) throw new Error(`Duplicate identifier in dataset section ${section}: ${id}`)
      if (!recordsById.has(id)) throw new Error(`Unknown identifier in dataset section ${section}: ${id}`)
      selected.add(id)
      if (!selectionField) return recordsById.get(id)
      const fields = Object.fromEntries(Object.entries(identifier).filter(([field]) => field !== selectionField))
      return { ...recordsById.get(id), ...fields }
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

const summaryPersonalInfoFields = [
  ['firstName', 'firstNameId'],
  ['lastName', 'lastNameId'],
  ['address', 'addressId'],
  ['birthday', 'birthdayId'],
  ['email', 'emailId'],
  ['employmentOption', 'employmentOptionId', true],
  ['phone', 'phoneId', true]
]

const resolveSummaryPersonalInfo = records => {
  const personalInfoById = new Map(personalInfo.data.map(record => [record.id, record]))
  return records.map(record => {
    const resolved = { ...record }
    for (const [type, idField, multiple = false] of summaryPersonalInfoFields) {
      const ids = record[idField]
      if (multiple && !Array.isArray(ids)) {
        throw new Error(`Expected ${idField} array in summary ${record.id}`)
      }
      const resolveId = id => {
        const reference = personalInfoById.get(id)
        if (!reference) {
          throw new Error(`Unknown personalInfo identifier in summary ${record.id} (${idField}): ${id}`)
        }
        if (reference.type !== type) {
          throw new Error(`Expected ${type} personalInfo in summary ${record.id} (${idField}): ${id}`)
        }
        return reference
      }
      resolved[type] = multiple ? ids.map(resolveId) : resolveId(ids)
    }
    return resolved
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

const groupSkills = skills => {
  const groups = []
  const parentIds = new Set(skills.filter(skill => skill.groupId != null).map(skill => skill.groupId))
  const groupsById = new Map()
  for (const skill of skills) {
    const groupId = skill.groupId ?? (parentIds.has(skill.id) ? skill.id : null)
    if (groupId === null) {
      groups.push({ name: null, skills: [skill] })
      continue
    }
    let group = groupsById.get(groupId)
    if (!group) {
      group = { name: skill.groupName ?? skill.name, skills: [] }
      groupsById.set(groupId, group)
      groups.push(group)
    }
    group.skills.push(skill)
  }
  return groups
}

export default function templateData(language = 'en', datasetName = 'portfolio') {
  if (!Object.hasOwn(languages, language)) throw new Error(`Unsupported language: ${language}`)
  if (!Object.hasOwn(datasets, datasetName)) throw new Error(`Unknown dataset: ${datasetName}`)

  const datasetOptions = Object.entries(datasets).map(([id, dataset]) => ({
    id,
    name: typeof dataset.name === 'string' && dataset.name.trim() ? dataset.name : id,
    template: dataset.template,
    path: pagePath(id, language)
  }))

  const { summaryId, ...datasetSections } = datasets[datasetName]
  const selected = resolveDataset({
    ...datasetSections,
    summary: [summaryId]
  }, {
    ...collections,
    summary: resolveSummaryPersonalInfo(
      resolveReferences(summary.data, positions.data, 'position', 'summary')
    ),
    language: Object.entries(languages).map(([code, locale]) => ({ code, name: locale.name })),
    education: resolveReferences(
      resolveReferences(education.data, organizations.data, 'organization', 'education'),
      qualifications.data, 'qualification', 'education'
    ),
    experience: resolveReferences(
      resolveReferences(experience.data, organizations.data, 'organization', 'experience'),
      positions.data, 'position', 'experience'
    ),
    recommendation: resolveReferences(recommendations.data, positions.data, 'position', 'recommendation'),
    certification: resolveReferences(
      resolveReferences(certifications.data, organizations.data, 'organization', 'certification'),
      qualifications.data, 'qualification', 'certification'
    ),
    training: resolveReferences(
      resolveReferences(training.data, organizations.data, 'organization', 'training', { optional: true }),
      qualifications.data, 'qualification', 'training'
    )
  })
  selected.personalInfo = selected.summary.flatMap(record =>
    summaryPersonalInfoFields.flatMap(([type]) =>
      Array.isArray(record[type]) ? record[type] : [record[type]]
    )
  )
  selected.language = selected.language.map(record => {
    if (!Object.hasOwn(langLevel, record.level)) {
      throw new Error(`Unknown language level in language ${record.code}: ${record.level}`)
    }
    return { ...record, level: langLevel[record.level] }
  })
  const responsibilityRecords = resolveReferences(
    responsibilities.data, technologies.data, 'technology', 'responsibility', { multiple: true }
  )
  selected.experience = selected.experience.map(experience => {
    const withResponsibilities = resolveReferences(
      experience.responsibility, responsibilityRecords, 'responsibility', `experience ${experience.id}`
    )
    const withOutcomes = resolveReferences(
      withResponsibilities, outcomes.data, 'outcome', `experience ${experience.id}`, { optional: true }
    )
    const resolved = resolveReferences(
      withOutcomes, technologies.data, 'technology', `experience ${experience.id}`, { multiple: true }
    )
    return {
      ...experience,
      responsibility: resolved.map(item => ({
        ...item.responsibility,
        ...(item.outcome ? { outcome: item.outcome } : {}),
        technologyId: item.technologyId,
        technology: item.technology
      }))
    }
  })
  const formatDate = (value, includeDay = false) => {
    if (!value) return ''

    const [year, month, day] = value.split('-').map(Number)
    const options = day === 1 && !includeDay
      ? { month: 'long', year: 'numeric', timeZone: 'UTC' }
      : { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }

    return new Intl.DateTimeFormat(languages[language].dateLocale, options)
      .format(new Date(Date.UTC(year, month - 1, day)))
  }

  const {
    project, skill, recommendation, certification, language: selectedLanguages,
    interest, qualification, ...remaining
  } = localize(selected, language)
  const skillRecordsById = new Map(skills.data.map(record => [record.id, record]))
  const skillsWithGroupNames = skill.map(record => {
    if (record.groupId == null) return record
    const group = skillRecordsById.get(record.groupId)
    if (!group) {
      throw new Error(`Unknown skill group in skill ${record.id}: ${record.groupId}`)
    }
    return { ...record, groupName: localize(group.name, language) }
  })
  const skillGroups = groupSkills(skillsWithGroupNames)

  return {
    language, languageInfo: languages, text: messages[language], pagePath, formatDate, datasetName, datasetOptions,
    ...remaining, projects: project, skills: skill, recommendations: recommendation,
    skillGroups,
    certifications: certification, languages: selectedLanguages, interests: interest,
    qualifications: qualification
  }
}
