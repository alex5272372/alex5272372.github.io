import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import ejs from 'ejs'
import templateData, { resolveOrganizations, resolveDataset } from '../src/templateData.js'
import { locales, pagePath } from '../src/translations.js'
import portfolioDataset from '../src/datasets/portfolio.json' with { type: 'json' }
import printResumeDataset from '../src/datasets/print-resume.json' with { type: 'json' }

const originalExperience = JSON.parse(await readFile(new URL('../src/data/experience.json', import.meta.url)))
const certifications = JSON.parse(await readFile(new URL('../src/data/certifications.json', import.meta.url)))
const education = JSON.parse(await readFile(new URL('../src/data/education.json', import.meta.url)))
const training = JSON.parse(await readFile(new URL('../src/data/training.json', import.meta.url)))
const organizations = JSON.parse(await readFile(new URL('../src/data/organizations.json', import.meta.url)))
const portfolio = JSON.parse(await readFile(new URL('../src/datasets/portfolio.json', import.meta.url)))
const printResume = JSON.parse(await readFile(new URL('../src/datasets/print-resume.json', import.meta.url)))

test('datasets select translated records independently and in identifier order', () => {
  for (const language of Object.keys(locales)) {
    for (const [name, dataset] of Object.entries({ portfolio, 'print-resume': printResume })) {
      const data = templateData(language, name)
      const source = originalExperience.find(item => item.id === dataset.experience[0])
      assert.equal(data.experience[0].name, source.name[language])
      assert.deepEqual(data.experience.map(item => item.id), dataset.experience)
      assert.deepEqual(data.personalInfo.map(item => item.id), dataset.personalInfo)
      assert.deepEqual(data.languages.map(item => item.code), dataset.languages)
    }
  }
  assert.throws(() => templateData('unknown'), /Unsupported language/)
  assert.throws(() => templateData('en', 'unknown'), /Unknown dataset/)
})

test('dataset references are validated and preserve their order', () => {
  const sources = {
    experience: [{ id: 1 }, { id: 2 }],
    languages: [{ code: 'en' }, { code: 'ua' }]
  }
  const dataset = { experience: [2, 1], languages: ['ua'] }
  assert.deepEqual(resolveDataset(dataset, sources), {
    experience: [{ id: 2 }, { id: 1 }],
    languages: [{ code: 'ua' }]
  })
  assert.throws(() => resolveDataset({ ...dataset, experience: [3] }, sources), /Unknown identifier/)
  assert.throws(() => resolveDataset({ ...dataset, experience: [1, 1] }, sources), /Duplicate identifier/)
  assert.throws(() => resolveDataset({ experience: [1] }, sources), /Missing identifier array/)
  assert.throws(() => resolveDataset({ ...dataset, extra: [] }, sources), /Unknown dataset section/)
  assert.throws(() => resolveDataset(dataset, { ...sources, experience: [{ id: 1 }, { id: 1 }] }), /duplicate identifier/)
})

test('data records no longer contain state fields', async () => {
  const directory = new URL('../src/data/', import.meta.url)
  for (const file of (await readdir(directory)).filter(name => name.endsWith('.json'))) {
    const records = JSON.parse(await readFile(new URL(file, directory)))
    for (const record of records) assert.ok(!Object.hasOwn(record, 'state'), file)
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
  const selectedIds = portfolioDataset.certifications.slice()
  portfolioDataset.certifications.splice(0, portfolioDataset.certifications.length, ...certifications.map(item => item.id))
  try {
    for (const language of Object.keys(locales)) {
      const data = templateData(language)
      const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), data)
      for (const item of data.certifications) {
        const source = certifications.find(record => record.id === item.id)
        const organization = organizations.find(record => record.id === source.organization)
        const expected = item.certificateNumber
          ? `${item.name} (${data.text.certificate} ${item.certificateNumber})`
          : item.name
        assert.equal(item.organization.name, organization.name[language])
        assert.ok(html.includes(`${expected}</h5>`), `${language}: ${expected}`)
        assert.ok(html.includes(`<strong>${organization.name[language]}</strong>`), `${language}: ${organization.name[language]}`)
      }
      assert.ok(!html.includes('undefined'))
      assert.ok(!html.includes('[object Object]'))
    }
  } finally {
    portfolioDataset.certifications.splice(0, portfolioDataset.certifications.length, ...selectedIds)
  }
})

test('organization references are resolved and validated', () => {
  for (const [section, records] of [['education', education], ['experience', originalExperience], ['certification', certifications]]) {
    const resolved = resolveOrganizations(records, organizations, section)
    assert.deepEqual(resolved.map(item => item.organization.id), records.map(item => item.organization))
    assert.ok(records.every(item => Number.isInteger(item.organization) && !Object.hasOwn(item, 'institution') && !Object.hasOwn(item, 'company')))
    assert.throws(() => resolveOrganizations([{ id: 8, organization: 99 }], organizations, section),
      new RegExp(`Unknown organization identifier in ${section} 8: 99`))
  }
  assert.throws(() => resolveOrganizations([], [{ id: 1 }, { id: 1 }], 'education'), /duplicate identifier in organizations/)
  assert.throws(() => resolveOrganizations([], [{}], 'education'), /Missing or duplicate identifier in organizations/)
  assert.throws(() => resolveOrganizations([{ id: 8 }], organizations, 'education'), /Unknown organization identifier in education 8/)
  assert.throws(() => resolveOrganizations([{ id: 8, organization: 99 }], organizations, 'training'), /Unknown organization identifier in training 8: 99/)
  assert.throws(() => resolveOrganizations([{ id: 8, organization: null }], organizations, 'training'), /Unknown organization identifier in training 8: null/)
})

test('experience organizations and optional links render in both pages in each language', async () => {
  const datasets = [portfolioDataset, printResumeDataset]
  const selectedIds = datasets.map(dataset => dataset.experience.slice())
  for (const dataset of datasets) {
    dataset.experience.splice(0, dataset.experience.length, ...originalExperience.map(item => item.id))
  }
  try {
    for (const language of Object.keys(locales)) {
      for (const page of ['portfolio', 'print-resume']) {
        const data = templateData(language, page)
        const html = await ejs.renderFile(path.resolve('src', 'templates', `${page}.ejs`), data)
        assert.equal(data.experience.length, originalExperience.length)
        for (const item of data.experience) {
          const source = originalExperience.find(record => record.id === item.id)
          const organization = organizations.find(record => record.id === source.organization)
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
  } finally {
    datasets.forEach((dataset, index) => {
      dataset.experience.splice(0, dataset.experience.length, ...selectedIds[index])
    })
  }
})

test('education organizations render in both pages in each language', async () => {
  for (const language of Object.keys(locales)) {
    for (const page of ['portfolio', 'print-resume']) {
      const data = templateData(language, page)
      const html = await ejs.renderFile(path.resolve('src', 'templates', `${page}.ejs`), data)
      for (const item of [...data.education, ...data.experience, ...data.summary]) {
        assert.ok(html.includes(ejs.escapeXML(item.name)), `${page} ${language}: ${item.name}`)
      }
      for (const item of data.education) {
        const source = education.find(record => record.id === item.id)
        const organization = organizations.find(record => record.id === source.organization)
        assert.equal(item.organization.name, organization.name[language])
        assert.ok(html.includes(`<strong>${organization.name[language]}</strong>`), `${page} ${language}: ${organization.name[language]}`)
      }
      assert.ok(!html.includes('[object Object]'))
    }
  }
})

test('training organizations are resolved and rendered in each language', async () => {
  const selectedIds = portfolioDataset.training.slice()
  portfolioDataset.training.splice(0, portfolioDataset.training.length, ...training.map(item => item.id))
  try {
    for (const language of Object.keys(locales)) {
      const data = templateData(language)
      const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), data)
      assert.equal(data.training.length, training.length)
      for (const item of data.training) {
        const source = training.find(record => record.id === item.id)
        assert.ok(!Object.hasOwn(source, 'institution'))
        assert.ok(html.includes(ejs.escapeXML(item.name)))
        if (Object.hasOwn(source, 'organization')) {
          const organization = organizations.find(record => record.id === source.organization)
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
      { name: 'Training without organization', startDate: '2020-01-01', description: 'First course' },
      { name: 'Training with organization', organization: { name: 'Training provider' }, startDate: '2021-01-01', endDate: '2022-01-01', description: 'Second course' },
      { name: 'Training without dates', organization: { name: 'Another provider' } }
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
        assert.ok(html.includes(`href="${pagePath('portfolio', language)}"`))
        assert.ok(html.includes(`href="${pagePath('print-resume', language)}"`))
        assert.ok(html.includes(data.text.placeholderDescription))
        assert.doesNotMatch(html, /carousel|data-bs-slide/)
        assert.equal((html.match(/<article class="landing-card">/g) || []).length, 2)
      }
      if (page === 'portfolio') {
        assert.doesNotMatch(html, /<nav\b/)
        assert.ok(html.includes(`href="${pagePath('print-resume', language)}"`))
        assert.ok(html.includes(data.experience[0].responsibilities[0]))
        assert.ok(html.includes(data.specializations.map(item => item.name).join(', ')))
        assert.ok(html.includes('src="../img/profile.png"'))
      }
      if (page === 'print-resume') {
        assert.ok(html.includes('src="../img/profile.png"'))
      }
    }
  }
})
