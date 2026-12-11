import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import ejs from 'ejs'
import templateData, { resolveReferences, resolveDataset } from '../src/templateData.js'
import { langLevel, locales, pagePath } from '../src/translations.js'
import portfolioDataset from '../src/dataset/portfolio.json' with { type: 'json' }
import printResumeDataset from '../src/dataset/print-resume.json' with { type: 'json' }

const readDataFile = async name =>
  JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url))).data

const originalExperience = await readDataFile('experience')
const certifications = await readDataFile('certification')
const qualifications = await readDataFile('qualification')
const education = await readDataFile('education')
const training = await readDataFile('training')
const organizations = await readDataFile('organization')
const positions = await readDataFile('position')
const responsibilities = await readDataFile('responsibility')
const technologies = await readDataFile('technology')
const recommendations = await readDataFile('recommendation')
const portfolio = JSON.parse(await readFile(new URL('../src/dataset/portfolio.json', import.meta.url)))
const printResume = JSON.parse(await readFile(new URL('../src/dataset/print-resume.json', import.meta.url)))

test('datasets select translated records independently and in identifier order', () => {
  for (const language of Object.keys(locales)) {
    for (const [name, dataset] of Object.entries({ portfolio, 'print-resume': printResume })) {
      const data = templateData(language, name)
      const source = originalExperience.find(item => item.id === dataset.experience[0].experienceId)
      const position = positions.find(item => item.id === source.positionId)
      assert.equal(data.experience[0].position.name, position.name[language])
      assert.equal(data.language, language)
      assert.deepEqual(data.experience.map(item => item.id), dataset.experience.map(item => item.experienceId))
      assert.deepEqual(data.personalInfo.map(item => item.id), dataset.personalInfo)
      assert.deepEqual(data.languages.map(item => item.code), dataset.language.map(item => item.code))
      assert.deepEqual(data.languages.map(item => item.name), dataset.language.map(item => locales[item.code].name))
      assert.deepEqual(
        data.languages.map(item => item.level),
        dataset.language.map(item => langLevel[item.level])
      )
    }
  }
  assert.throws(() => templateData('unknown'), /Unsupported language/)
  assert.throws(() => templateData('en', 'unknown'), /Unknown dataset/)
})

test('language levels include the CEFR details', () => {
  assert.deepEqual(
    Object.values(langLevel).map(({ name, approximateVocabularyWords, approximateStudyHours, description }) =>
      [name, approximateVocabularyWords, approximateStudyHours, description]),
    [
      ['Beginner', 700, { min: 100, max: 100 }, 'Use simple phrases for basic needs'],
      ['Pre-intermediate', 1500, { min: 180, max: 200 }, 'Use the language for everyday activities'],
      ['Intermediate', 2500, { min: 350, max: 400 }, 'Have simple conversations about familiar topics'],
      ['Upper-Intermediate', 4000, { min: 500, max: 600 }, 'Communicate confidently about many topics'],
      ['Advanced', 8000, { min: 700, max: 800 }, 'Express yourself fluently in any situation'],
      ['Mastery', 16000, { min: 1000, max: 1200 }, 'Speak with complete mastery']
    ]
  )
})

test('dataset references are validated and preserve their order', () => {
  const sources = {
    experience: [{ id: 1 }, { id: 2 }],
    language: [{ code: 'en' }, { code: 'ua' }]
  }
  const dataset = {
    experience: [
      { experienceId: 2, responsibilityId: [2], technologyId: [3] },
      { experienceId: 1, responsibilityId: [], technologyId: [] }
    ],
    language: [{ code: 'ua', level: 'fluent' }]
  }
  assert.deepEqual(resolveDataset(dataset, sources), {
    experience: [
      { id: 2, responsibilityId: [2], technologyId: [3] },
      { id: 1, responsibilityId: [], technologyId: [] }
    ],
    language: [{ code: 'ua', level: 'fluent' }]
  })
  assert.throws(() => resolveDataset({ ...dataset, experience: [{ experienceId: 3 }] }, sources), /Unknown identifier/)
  assert.throws(() => resolveDataset({
    ...dataset,
    experience: [{ experienceId: 1 }, { experienceId: 1 }]
  }, sources), /Duplicate identifier/)
  assert.throws(() => resolveDataset({ ...dataset, experience: [1] }, sources), /Expected experience object/)
  assert.throws(() => resolveDataset({ language: ['en'] }, sources), /Missing identifier array/)
  assert.throws(() => resolveDataset({ ...dataset, extra: [] }, sources), /Unknown dataset section/)
  assert.throws(() => resolveDataset({ ...dataset, languages: ['en'] }, sources), /Unknown dataset section: languages/)
  assert.throws(() => resolveDataset(dataset, { ...sources, experience: [{ id: 1 }, { id: 1 }] }), /duplicate identifier/)
})

test('dataset sections match data file names', async () => {
  const dataFiles = new Set((await readdir(new URL('../src/data/', import.meta.url))).filter(name => name.endsWith('.json')))
  const allowedFieldTypes = new Set(['text', 'date', 'number', 'boolean', 'json', 'reference'])
  const widthsByType = { text: 12, date: 10, number: 8, boolean: 8, json: 16, reference: 16 }
  for (const file of dataFiles) {
    const { data, fields } = JSON.parse(await readFile(new URL(file, new URL('../src/data/', import.meta.url))))
    assert.ok(Array.isArray(data), `${file} data must be an array`)
    assert.ok(Array.isArray(fields), `${file} fields must be an array`)
    const fieldNames = new Set()
    for (const field of fields) {
      assert.equal(typeof field.name, 'string', `${file} field name`)
      assert.equal(typeof field.label, 'string', `${file} field label`)
      assert.ok(allowedFieldTypes.has(field.type), `${file} field type: ${field.type}`)
      const expectedWidth = field.name === 'id' ? 6 : widthsByType[field.type]
      assert.equal(field.width, expectedWidth, `${file} width for ${field.name}`)
      if (field.type === 'reference') {
        assert.equal(typeof field.reference, 'string', `${file} reference field source`)
        assert.ok(dataFiles.has(`${field.reference}.json`), `${file} unknown reference source: ${field.reference}`)
      }
      assert.ok(!fieldNames.has(field.name), `${file} duplicate field: ${field.name}`)
      fieldNames.add(field.name)
    }
    for (const record of data) {
      for (const name of Object.keys(record)) assert.ok(fieldNames.has(name), `${file} missing grid field ${name}`)
    }
  }
  for (const dataset of [portfolio, printResume]) {
    for (const section of Object.keys(dataset)) {
      if (section !== 'language') assert.ok(dataFiles.has(`${section}.json`), `No data file for dataset section ${section}`)
    }
    for (const item of dataset.language) assert.ok(Object.hasOwn(locales, item.code), `Unknown locale ${item.code}`)
  }
})

test('skill percentages render progress bars with colors derived from their values', async () => {
  const data = templateData('en')
  data.skills = [
    { name: 'Beginner', percent: 0 },
    { name: 'Intermediate', percent: 50 },
    { name: 'Advanced', percent: 100 },
    { name: 'Unrated' }
  ]
  const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), data)
  for (const [name, percent, hue] of [['Beginner', 0, 0], ['Intermediate', 50, 60], ['Advanced', 100, 120]]) {
    assert.match(html, new RegExp(`${name}</h6>\\s*<h6 class="font-weight-bold">${percent}%</h6>[\\s\\S]*?style="background-color: hsl\\(${hue}, 70%, 35%\\);"\\s*role="progressbar"\\s*aria-valuenow="${percent}"`))
  }
  assert.match(html, /Unrated<\/h6>\s*<\/div>/)
  assert.equal((html.match(/role="progressbar"/g) || []).length, 3)
})

test('data records no longer contain state fields', async () => {
  const directory = new URL('../src/data/', import.meta.url)
  for (const file of (await readdir(directory)).filter(name => name.endsWith('.json'))) {
    const { data } = JSON.parse(await readFile(new URL(file, directory)))
    for (const record of data) assert.ok(!Object.hasOwn(record, 'state'), file)
  }
})

test('data files contain no title keys', async () => {
  const directory = new URL('../src/data/', import.meta.url)
  const checkKeys = (value, file) => {
    if (!value || typeof value !== 'object') return
    assert.ok(!Object.hasOwn(value, 'title'), file)
    Object.values(value).forEach(item => checkKeys(item, file))
  }
  for (const file of (await readdir(directory)).filter(name => name.endsWith('.json'))) {
    checkKeys(JSON.parse(await readFile(new URL(file, directory))), file)
  }
})

test('certifications render translated titles and organization names', async () => {
  const selectedIds = portfolioDataset.certification.slice()
  portfolioDataset.certification.splice(0, portfolioDataset.certification.length, ...certifications.map(item => item.id))
  try {
    for (const language of Object.keys(locales)) {
      const data = templateData(language)
      const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), data)
      for (const item of data.certifications) {
        const source = certifications.find(record => record.id === item.id)
        const organization = organizations.find(record => record.id === source.organizationId)
        const qualification = qualifications.find(record => record.id === source.qualificationId)
        const expected = item.certificateNumber
          ? `${qualification.name[language]} (${data.text.certificate} ${item.certificateNumber})`
          : qualification.name[language]
        assert.equal(item.organization.name, organization.name[language])
        assert.equal(item.qualification.name, qualification.name[language])
        assert.ok(html.includes(`${expected}</h5>`), `${language}: ${expected}`)
        assert.ok(html.includes(`<strong>${organization.name[language]}</strong>`), `${language}: ${organization.name[language]}`)
      }
      assert.ok(!html.includes('undefined'))
      assert.ok(!html.includes('[object Object]'))
    }
  } finally {
    portfolioDataset.certification.splice(0, portfolioDataset.certification.length, ...selectedIds)
  }
})

test('references are resolved and validated', () => {
  const resolvedCertifications = resolveReferences(certifications, qualifications, 'qualification', 'certification')
  assert.deepEqual(resolvedCertifications.map(item => item.qualification.id), certifications.map(item => item.qualificationId))
  assert.equal(certifications.find(item => item.id === 4).qualificationId, 1)
  for (const [section, records] of [['education', education], ['experience', originalExperience], ['certification', certifications]]) {
    const resolved = resolveReferences(records, organizations, 'organization', section)
    assert.deepEqual(resolved.map(item => item.organization.id), records.map(item => item.organizationId))
    assert.ok(records.every(item => Number.isInteger(item.organizationId) && !Object.hasOwn(item, 'institution') && !Object.hasOwn(item, 'company')))
    assert.throws(() => resolveReferences([{ id: 8, organizationId: 99 }], organizations, 'organization', section),
      new RegExp(`Unknown organization identifier in ${section} 8: 99`))
  }
  assert.ok(originalExperience.every(item => !Object.hasOwn(item, 'responsibilityId') && !Object.hasOwn(item, 'technologyId')))
  for (const [name, references] of [['organization', organizations], ['qualification', qualifications], ['position', positions]]) {
    assert.throws(() => resolveReferences([], [{ id: 1 }, { id: 1 }], name, 'test'), /duplicate identifier/)
    assert.throws(() => resolveReferences([], [{}], name, 'test'), /Missing or duplicate identifier/)
    assert.throws(() => resolveReferences([{ id: 8 }], references, name, 'test'), /Unknown .* identifier in test 8: undefined/)
    assert.throws(() => resolveReferences([{ id: 8, [`${name}Id`]: null }], references, name, 'test', { optional: true }), /Unknown .* identifier in test 8: null/)
  }
  assert.deepEqual(resolveReferences([{ id: 8 }], organizations, 'organization', 'training', { optional: true }), [{ id: 8 }])
  assert.throws(() => resolveReferences([{ id: 8, qualificationId: 99 }], qualifications, 'qualification', 'certification'),
    /Unknown qualification identifier in certification 8: 99/)
})

test('responsibility references preserve order and validate arrays', () => {
  const options = { multiple: true }
  const refs = [{ id: 1, name: 'First' }, { id: 2, name: 'Second' }]
  const result = resolveReferences([{ id: 8, responsibilityId: [2, 1] }, { id: 9, responsibilityId: [] }], refs, 'responsibility', 'experience', options)
  assert.deepEqual(result.map(item => item.responsibility.map(value => value.name)), [['Second', 'First'], []])
  assert.throws(() => resolveReferences([{ id: 8, responsibilityId: [3] }], refs, 'responsibility', 'experience', options),
    /Unknown responsibility identifier in experience 8: 3/)
  for (const value of [undefined, null, 1]) {
    assert.throws(() => resolveReferences([{ id: 8, responsibilityId: value }], refs, 'responsibility', 'experience', options),
      /Expected responsibilityId array in experience 8/)
  }
})

test('recommendation positions render in each language', async () => {
  for (const language of Object.keys(locales)) {
    const data = templateData(language)
    const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), data)
    for (const item of data.recommendations) {
      const source = recommendations.find(record => record.id === item.id)
      const position = positions.find(record => record.id === source.positionId)
      assert.equal(item.position.name, position.name[language])
      assert.ok(html.includes(`<span>${ejs.escapeXML(position.name[language])}</span>`))
    }
  }
})

test('experience positions, organizations and optional links render in both pages in each language', async () => {
  for (const language of Object.keys(locales)) {
    for (const page of ['portfolio', 'print-resume']) {
      const data = templateData(language, page)
      const html = await ejs.renderFile(path.resolve('src', 'templates', `${page}.ejs`), data)
      const dataset = page === 'portfolio' ? portfolioDataset : printResumeDataset
      assert.equal(data.experience.length, dataset.experience.length)
      for (const item of data.experience) {
        const source = originalExperience.find(record => record.id === item.id)
        const datasetRecord = dataset.experience.find(record => record.experienceId === item.id)
        const organization = organizations.find(record => record.id === source.organizationId)
        const position = positions.find(record => record.id === source.positionId)
        const expectedResponsibilities = datasetRecord.responsibilityId.map(id => responsibilities.find(record => record.id === id).name[language])
        assert.deepEqual(item.responsibility.map(record => record.name), expectedResponsibilities)
        const expectedTechnologies = datasetRecord.technologyId.map(id => {
          const name = technologies.find(record => record.id === id).name
          return typeof name === 'string' ? name : name[language]
        })
        assert.deepEqual(item.technology.map(record => record.name), expectedTechnologies)
        for (const responsibility of expectedResponsibilities) {
          assert.ok(html.includes(`<li>${ejs.escapeXML(responsibility)}</li>`), `${page} ${language}: ${responsibility}`)
        }
        assert.equal(item.position.name, position.name[language])
        const heading = page === 'portfolio' ? 'h5 class="font-weight-bold mb-1"' : 'h3'
        const closing = page === 'portfolio' ? 'h5' : 'h3'
        assert.ok(html.includes(`<${heading}>${ejs.escapeXML(position.name[language])}</${closing}>`), `${page} ${language}: ${position.name[language]}`)
        const name = typeof organization.name === 'string' ? organization.name : organization.name[language]
        assert.equal(item.organization.name, name)
        assert.equal(item.organization.url, organization.url)
        const escapedName = ejs.escapeXML(name)
        if (organization.url) {
          assert.ok(html.includes(`<a href="${ejs.escapeXML(organization.url)}">${escapedName}</a>`), `${page} ${language}: ${name}`)
        } else {
          const escapedPattern = escapedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          assert.match(html, new RegExp(`\\n\\s+${escapedPattern}\\s*\\n`), `${page} ${language}: ${name}`)
        }
      }
    }
  }
  assert.deepEqual(portfolioDataset.experience, printResumeDataset.experience)
})

test('education qualifications and organizations render in both pages in each language', async () => {
  for (const language of Object.keys(locales)) {
    for (const page of ['portfolio', 'print-resume']) {
      const data = templateData(language, page)
      const html = await ejs.renderFile(path.resolve('src', 'templates', `${page}.ejs`), data)
      for (const item of data.summary) {
        assert.ok(html.includes(ejs.escapeXML(item.name)), `${page} ${language}: ${item.name}`)
      }
      for (const item of data.education) {
        const source = education.find(record => record.id === item.id)
        const organization = organizations.find(record => record.id === source.organizationId)
        const qualification = qualifications.find(record => record.id === source.qualificationId)
        assert.equal(item.qualification.name, qualification.name[language])
        const heading = page === 'portfolio' ? 'h5 class="font-weight-bold mb-1"' : 'h3'
        const closing = page === 'portfolio' ? 'h5' : 'h3'
        assert.ok(html.includes(`<${heading}>${ejs.escapeXML(qualification.name[language])}</${closing}>`), `${page} ${language}: ${qualification.name[language]}`)
        assert.equal(item.organization.name, organization.name[language])
        assert.ok(html.includes(`<strong>${organization.name[language]}</strong>`), `${page} ${language}: ${organization.name[language]}`)
      }
      assert.ok(!html.includes('[object Object]'))
    }
  }
})

test('training qualifications and organizations render in each language', async () => {
  const selectedIds = portfolioDataset.training.slice()
  portfolioDataset.training.splice(0, portfolioDataset.training.length, ...training.map(item => item.id))
  try {
    for (const language of Object.keys(locales)) {
      const data = templateData(language)
      const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), data)
      assert.equal(data.training.length, training.length)
      for (const item of data.training) {
        const source = training.find(record => record.id === item.id)
        const qualification = qualifications.find(record => record.id === source.qualificationId)
        assert.ok(!Object.hasOwn(source, 'institution'))
        assert.equal(item.qualification.name, qualification.name[language])
        assert.ok(html.includes(`<h5 class="font-weight-bold mb-1">${ejs.escapeXML(qualification.name[language])}</h5>`))
        if (Object.hasOwn(source, 'organizationId')) {
          const organization = organizations.find(record => record.id === source.organizationId)
          assert.equal(item.organization.name, organization.name[language])
          assert.ok(html.includes(`<strong>${ejs.escapeXML(organization.name[language])}</strong>`))
        } else {
          assert.ok(!Object.hasOwn(item, 'organization'))
        }
      }
      assert.ok(!html.includes('[object Object]'))
    }
  } finally {
    portfolioDataset.training.splice(0, portfolioDataset.training.length, ...selectedIds)
  }
})

test('selected training records render with optional organization and dates', async () => {
  const data = templateData('en')
  const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), {
    ...data,
    training: [
      { qualification: { name: 'Training without organization' }, startDate: '2020-01-01', description: 'First course' },
      { qualification: { name: 'Training with organization' }, organization: { name: 'Training provider' }, startDate: '2021-01-01', endDate: '2022-01-01', description: 'Second course' },
      { qualification: { name: 'Training without dates' }, organization: { name: 'Another provider' } }
    ]
  })
  assert.ok(html.includes('Training without organization'))
  assert.ok(html.includes('Training with organization'))
  assert.ok(html.includes('Training provider'))
  assert.ok(html.includes('<strong>Another provider</strong>'))
  assert.ok(html.includes('January 2021 - January 2022'))
})

test('each localized page links to the same page in all languages', async () => {
  for (const language of Object.keys(locales)) {
    for (const page of ['index', 'portfolio', 'print-resume']) {
      const data = templateData(language, page === 'print-resume' ? 'print-resume' : 'portfolio')
      const template = page === 'index'
        ? path.resolve('src', 'index.ejs')
        : path.resolve('src', 'templates', `${page}.ejs`)
      const html = await ejs.renderFile(template, data)
      assert.match(html, new RegExp(`<html lang="${locales[language].htmlLang}">`))
      assert.ok(html.includes('class="language-flag"'))
      assert.ok(!html.includes('undefined'))
      for (const code of Object.keys(locales)) {
        assert.ok(html.includes(`href="${pagePath(page, code)}"`), `${page} ${language}: ${code}`)
      }
      if (page === 'index') {
        assert.equal((html.match(/class="landing-card(?: landing-card-link)?"/g) || []).length, 4)
        assert.equal((html.match(/class="landing-image"/g) || []).length, 4)
        assert.ok(html.includes('src="img/landing-portfolio.jpg"'))
        assert.ok(html.includes('src="img/landing-resume.jpg"'))
        assert.ok(html.includes(`href="${pagePath('portfolio', language)}"`))
        assert.ok(html.includes(`href="${pagePath('print-resume', language)}"`))
        assert.ok(html.includes(data.text.placeholderDescription))
        assert.doesNotMatch(html, /carousel|data-bs-slide/)
        assert.ok(html.includes('href="data-editor.html"'))
        assert.equal((html.match(/<article class="landing-card">/g) || []).length, 1)
      }
      if (page === 'portfolio') {
        assert.doesNotMatch(html, /<nav\b/)
        assert.ok(html.includes(`href="${pagePath('print-resume', language)}"`))
        assert.ok(html.includes(ejs.escapeXML(data.experience[0].responsibility[0].name)))
        assert.ok(html.includes(data.qualifications.map(item => item.name).join(', ')))
        assert.ok(html.includes('src="../img/profile.png"'))
      }
      if (page === 'print-resume') {
        assert.ok(html.includes('src="../img/profile.png"'))
      }
    }
  }
})
