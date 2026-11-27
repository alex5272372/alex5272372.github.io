import projects from './data/projects.json' with { type: 'json' }
import education from './data/education.json' with { type: 'json' }
import experience from './data/experience.json' with { type: 'json' }
import skills from './data/skills.json' with { type: 'json' }
import recommendations from './data/recommendations.json' with { type: 'json' }
import summary from './data/summary.json' with { type: 'json' }
import personalInfo from './data/personalInfo.json' with { type: 'json' }
import certifications from './data/certifications.json' with { type: 'json' }
import languages from './data/languages.json' with { type: 'json' }
import training from './data/training.json' with { type: 'json' }
import interests from './data/interests.json' with { type: 'json' }
import positions from './data/positions.json' with { type: 'json' }
import { locales, messages, pagePath } from './translations.js'

const appState = 'main'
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

export default function templateData(language = 'en') {
  if (!Object.hasOwn(locales, language)) throw new Error(`Unsupported language: ${language}`)

  const filterByState = items => items.filter(item => item.state === appState).map(item => localize(item, language))
  const filterAndSortByStartDate = items =>
    filterByState(items).sort((a, b) => b.startDate.localeCompare(a.startDate))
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
    projects: filterByState(projects),
    education: filterAndSortByStartDate(education),
    experience: filterAndSortByStartDate(experience),
    skills: filterByState(skills),
    recommendations: filterByState(recommendations),
    summary: filterByState(summary),
    personalInfo: filterByState(personalInfo),
    certifications: filterByState(certifications),
    languages: filterByState(languages),
    training: filterByState(training),
    interests: filterByState(interests),
    positions: filterByState(positions)
  }
}
