import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import ejs from 'ejs'
import templateData, { resolveDataset } from '../src/templateData.js'
import { locales, pagePath } from '../src/translations.js'

const originalExperience = JSON.parse(await readFile(new URL('../src/data/experience.json', import.meta.url)))
const certifications = JSON.parse(await readFile(new URL('../src/data/certifications.json', import.meta.url)))
const portfolio = JSON.parse(await readFile(new URL('../src/datasets/portfolio.json', import.meta.url)))
const printResume = JSON.parse(await readFile(new URL('../src/datasets/print-resume.json', import.meta.url)))

test('datasets select translated records independently and in identifier order', () => {
  for (const language of Object.keys(locales)) {
    for (const [name, dataset] of Object.entries({ portfolio, 'print-resume': printResume })) {
      const data = templateData(language, name)
      const source = originalExperience.find(item => item.id === dataset.experience[0])
      assert.equal(data.experience[0].title, source.title[language])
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

test('certification numbers are displayed with translated titles when present', async () => {
  for (const language of Object.keys(locales)) {
    const data = templateData(language)
    const records = certifications.map(item => ({ ...item, title: item.title[language] }))
    const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), {
      ...data,
      certifications: records
    })
    for (const item of records) {
      const expected = item.certificateNumber
        ? `${item.title} (${data.text.certificate} ${item.certificateNumber})`
        : item.title
      assert.ok(html.includes(`${expected}</h5>`), `${language}: ${expected}`)
    }
    assert.ok(!html.includes('undefined'))
  }
})

test('selected training records render with optional institution and dates', async () => {
  const data = templateData('en')
  const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), {
    ...data,
    training: [
      { title: 'Training without institution', startDate: '2020-01-01', description: 'First course' },
      { title: 'Training with institution', institution: 'Training provider', startDate: '2021-01-01', endDate: '2022-01-01', description: 'Second course' }
    ]
  })
  assert.ok(html.includes('Training without institution'))
  assert.ok(html.includes('Training with institution'))
  assert.ok(html.includes('Training provider'))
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
        assert.ok(html.includes(data.specializations.map(item => item.title).join(', ')))
        assert.ok(html.includes('src="../img/profile.png"'))
      }
      if (page === 'print-resume') {
        assert.ok(html.includes('src="../img/profile.png"'))
      }
    }
  }
})
