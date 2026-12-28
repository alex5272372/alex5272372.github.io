import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import ejs from 'ejs'
import templateData, { datasets } from '../src/templateData.js'
import { langLevel, languages } from '../src/js/common.js'
import { pagePath } from '../src/translations.js'
import portfolioDataset from '../src/dataset/portfolio.json' with { type: 'json' }
import printResumeDataset from '../src/dataset/print-resume.json' with { type: 'json' }

const readDataFile = async name =>
  JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url))).data

const originalExperience = await readDataFile('experience')
const positions = await readDataFile('position')

test('datasets select translated records independently and in identifier order', () => {
  for (const language of Object.keys(languages)) {
    for (const [name, dataset] of Object.entries({
      portfolio: portfolioDataset,
      'print-resume': printResumeDataset
    })) {
      const data = templateData(language, name)
      const source = originalExperience.find(item => item.id === dataset.experience[0].experienceId)
      const position = positions.find(item => item.id === source.positionId)
      assert.equal(data.experience[0].position.name, position.name[language])
      assert.equal(data.language, language)
      assert.deepEqual(data.experience.map(item => item.id), dataset.experience.map(item => item.experienceId))
      const summaryPersonalInfo = data.summary.flatMap(summary => [
        summary.firstName,
        summary.lastName,
        ...[].concat(summary.address),
        summary.birthday,
        ...[].concat(summary.email),
        ...summary.employmentOption,
        ...summary.phone
      ])
      assert.deepEqual(data.personalInfo.map(item => item.id), summaryPersonalInfo.map(item => item.id))
      assert.deepEqual(data.languages.map(item => item.code), dataset.language.map(item => item.code))
      assert.deepEqual(data.languages.map(item => item.name), dataset.language.map(item => languages[item.code].name))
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
    Object.values(langLevel).map(({ name, vocabularyWords, studyHours, description }) =>
      [name, vocabularyWords, studyHours, description]),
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

test('each localized page links to the same page in all languages', async () => {
  for (const language of Object.keys(languages)) {
    for (const page of ['index', ...Object.keys(datasets)]) {
      const template = page === 'index'
        ? path.resolve('src', 'index.ejs')
        : path.resolve('src', 'templates', `${datasets[page].template}.ejs`)
      const pageData = templateData(language, page === 'index' ? 'portfolio' : page)
      const html = await ejs.renderFile(template, pageData)
      assert.match(html, new RegExp(`<html lang="${languages[language].htmlLang}">`))
      assert.ok(html.includes('class="language-flag"'))
      const flags = html.match(/<svg class="language-flag"[^>]*>/g) || []
      assert.equal(flags.length, Object.keys(languages).length + 1)
      for (const flag of flags) assert.match(flag, /width="30" height="20"/)
      assert.ok(!html.includes('undefined'))
      if (page !== 'index') {
        assert.ok(html.includes(`href="${pagePath('index', language)}"`))
        assert.match(html, /<i class="fas fa-home" aria-hidden="true"><\/i>/)
        assert.ok(html.includes(`<span>${ejs.escapeXML(pageData.text.home)}</span>`))
      }
      for (const code of Object.keys(languages)) {
        assert.ok(html.includes(`href="${pagePath(page, code)}"`), `${page} ${language}: ${code}`)
      }
      if (page === 'index') {
        assert.equal((html.match(/class="landing-card(?: [^"]*)?"/g) || []).length, 4)
        assert.equal((html.match(/class="landing-image"/g) || []).length, 4)
        assert.ok(html.includes('src="img/landing-portfolio.jpg"'))
        assert.ok(html.includes('src="img/landing-resume.jpg"'))
        assert.ok(html.includes('src="img/landing-data-editor.svg"'))
        assert.ok(html.includes('src="img/landing-dataset-editor.svg"'))
        assert.ok(html.includes(`href="${pagePath('portfolio', language)}"`))
        assert.ok(html.includes(`href="${pagePath('print-resume', language)}"`))
        assert.ok(html.includes('id="resume-dataset-select"'))
        for (const option of pageData.datasetOptions) {
          assert.ok(html.includes(`<option value="${option.path}"`))
        }
        const defaultDataset = pageData.datasetOptions.find(option => option.id === 'print-resume') ||
          pageData.datasetOptions.find(option => option.template === 'print-resume') ||
          pageData.datasetOptions[0]
        assert.ok(html.includes(`<option value="${defaultDataset.path}" selected>`))
        assert.ok(html.includes(`id="resume-dataset-link" class="landing-action" href="${defaultDataset.path}"`))
        assert.doesNotMatch(html, /carousel|data-bs-slide/)
        assert.ok(html.includes('href="data-editor.html"'))
        assert.ok(html.includes('href="dataset-editor.html"'))
      }
      if (page !== 'index' && datasets[page].template === 'portfolio') {
        assert.doesNotMatch(html, /<nav\b/)
        assert.ok(html.includes(`href="${pagePath('print-resume', language)}"`))
        assert.ok(html.includes(ejs.escapeXML(pageData.experience[0].responsibility[0].name)))
        assert.ok(html.includes(pageData.qualifications.map(item => item.name).join(', ')))
        assert.ok(html.includes('src="../img/profile.png"'))
      }
      if (page !== 'index' && datasets[page].template === 'print-resume') {
        assert.ok(html.includes('src="../img/profile.png"'))
      }
    }
  }
})

test('print resume renders its selected language proficiencies', async () => {
  for (const language of Object.keys(languages)) {
    const data = templateData(language, 'print-resume')
    const html = await ejs.renderFile(path.resolve('src', 'templates', 'print-resume.ejs'), data)
    assert.ok(html.includes(`<h2 class="resume-section-title">${data.text.languages}</h2>`))
    for (const item of data.languages) {
      assert.ok(html.includes(`${item.name}: ${item.level.name}`))
    }
  }
})

test('job-specific full resume renders its selected certifications and training', async () => {
  const data = templateData('en', 'yug-neftegaz-1c-programmer')
  const html = await ejs.renderFile(
    path.resolve('src', 'templates', 'full-resume.ejs'),
    data
  )

  assert.match(html, /1C:Professional - Platform 8\.2/)
  assert.match(html, /1C:Professional - Accounting for Ukraine/)
  assert.match(html, /Cost Calculation Algorithms in RAUZ Mode/)
  assert.match(html, /Accountant/)
})

test('editors link home with an icon', async () => {
  for (const editor of ['data-editor', 'dataset-editor']) {
    const html = await ejs.renderFile(path.resolve('src', 'templates', `${editor}.ejs`), templateData('en'))
    assert.match(html, /<a class="home-link" href="index\.html">/)
    assert.match(html, /<i class="fas fa-home" aria-hidden="true"><\/i>/)
    assert.ok(html.includes('<span>Home</span>'))
  }
})

test('PostgreSQL administration appears in the Trinetix experience in both datasets', async () => {
  const responsibility = (await readDataFile('responsibility')).find(item => item.id === 75)
  assert.ok(originalExperience.find(item => item.id === 23).responsibilityId.includes(responsibility.id))
  for (const language of Object.keys(languages)) {
    for (const dataset of ['portfolio', 'print-resume']) {
      const data = templateData(language, dataset)
      const experience = data.experience.find(item => item.id === 23)
      assert.ok(experience.responsibility.some(item => item.id === responsibility.id))
      const html = await ejs.renderFile(path.resolve('src', 'templates', `${dataset}.ejs`), data)
      assert.ok(html.includes(ejs.escapeXML(responsibility.name[language])))
    }
  }
})

test('split experience responsibilities appear in both datasets', async () => {
  const ids = [50, 70, 52, 59, 53, 14]
  const experience = originalExperience.find(item => item.id === 20)
  assert.ok(ids.every(id => experience.responsibilityId.includes(id)))
  for (const language of Object.keys(languages)) {
    for (const dataset of ['portfolio', 'print-resume']) {
      const data = templateData(language, dataset)
      const selected = data.experience.find(item => item.id === 20).responsibility
      const html = await ejs.renderFile(path.resolve('src', 'templates', `${dataset}.ejs`), data)
      for (const id of ids) {
        const item = selected.find(record => record.id === id)
        assert.ok(item, `Missing responsibility ${id} in ${dataset}`)
        assert.ok(html.includes(ejs.escapeXML(item.name)))
      }
    }
  }
})
