import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import ejs from 'ejs'
import templateData from '../src/templateData.js'
import { languages } from '../src/js/common.js'
import portfolioDataset from '../src/dataset/portfolio.json' with { type: 'json' }

const readDataFile = async name =>
  JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url))).data

const certifications = await readDataFile('certification')
const qualifications = await readDataFile('qualification')
const organizations = await readDataFile('organization')
const positions = await readDataFile('position')
const recommendations = await readDataFile('recommendation')
const training = await readDataFile('training')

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

test('certifications render translated titles and organization names', async () => {
  const selectedIds = portfolioDataset.certification.slice()
  portfolioDataset.certification.splice(0, portfolioDataset.certification.length, ...certifications.map(item => item.id))
  try {
    for (const language of Object.keys(languages)) {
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

test('recommendation positions render in each language', async () => {
  for (const language of Object.keys(languages)) {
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

test('training qualifications and organizations render in each language', async () => {
  const selectedIds = portfolioDataset.training.slice()
  portfolioDataset.training.splice(0, portfolioDataset.training.length, ...training.map(item => item.id))
  try {
    for (const language of Object.keys(languages)) {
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

