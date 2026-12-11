export const languages = {
  en: { name: 'English', label: 'English', htmlLang: 'en', dateLocale: 'en-US' },
  ru: { name: 'Русский', label: 'Russian', htmlLang: 'ru', dateLocale: 'ru-RU' },
  ua: { name: 'Українська', label: 'Ukrainian', htmlLang: 'uk', dateLocale: 'uk-UA' },
  bg: { name: 'Български', label: 'Bulgarian', htmlLang: 'bg', dateLocale: 'bg-BG' }
}

export const langLevel = {
  A1: {
    name: 'Beginner',
    vocabularyWords: 700,
    studyHours: { min: 100, max: 100 },
    description: 'Use simple phrases for basic needs'
  },
  A2: {
    name: 'Pre-intermediate',
    vocabularyWords: 1500,
    studyHours: { min: 180, max: 200 },
    description: 'Use the language for everyday activities'
  },
  B1: {
    name: 'Intermediate',
    vocabularyWords: 2500,
    studyHours: { min: 350, max: 400 },
    description: 'Have simple conversations about familiar topics'
  },
  B2: {
    name: 'Upper-Intermediate',
    vocabularyWords: 4000,
    studyHours: { min: 500, max: 600 },
    description: 'Communicate confidently about many topics'
  },
  C1: {
    name: 'Advanced',
    vocabularyWords: 8000,
    studyHours: { min: 700, max: 800 },
    description: 'Express yourself fluently in any situation'
  },
  C2: {
    name: 'Mastery',
    vocabularyWords: 16000,
    studyHours: { min: 1000, max: 1200 },
    description: 'Speak with complete mastery'
  }
}
