import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import ejs from 'ejs'
import templateData, { datasets } from '../src/templateData.js'
import { languages } from '../src/js/common.js'
import { readReferenceDropdown, validateReferenceField } from '../src/js/reference-dropdown.js'

const readDataFile = async name =>
  JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url))).data

const certifications = await readDataFile('certification')
const qualifications = await readDataFile('qualification')
const organizations = await readDataFile('organization')
const positions = await readDataFile('position')
const recommendations = await readDataFile('recommendation')
const training = await readDataFile('training')

test('skill years render progress percentages on a five-year scale', async () => {
  const data = templateData('en')
  data.skills = [
    { name: 'Beginner', years: 0 },
    { name: 'Intermediate', years: 2.5 },
    { name: 'Four years', years: 4 },
    { name: 'Advanced', years: 5 },
    { name: 'Over five years', years: 8 },
    { name: 'Unrated' }
  ]
  data.skillGroups = data.skills.map(skill => ({ name: null, skills: [skill] }))
  const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), data)
  for (const [name, percent, hue] of [
    ['Beginner', 0, 0],
    ['Intermediate', 50, 60],
    ['Four years', 80, 96],
    ['Advanced', 100, 120],
    ['Over five years', 100, 120]
  ]) {
    assert.match(html, new RegExp(`${name}</h6>\\s*<h6 class="font-weight-bold">${percent}%</h6>[\\s\\S]*?style="background-color: hsl\\(${hue}, 70%, 35%\\);"\\s*role="progressbar"\\s*aria-valuenow="${percent}"`))
  }
  assert.match(html, /Unrated<\/h6>\s*<\/div>/)
  assert.equal((html.match(/role="progressbar"/g) || []).length, 5)
})

test('related skills render under one group heading without splitting the group', async () => {
  const data = templateData('en')
  data.skills = [
    { id: 56, name: 'GitHub', years: 2 },
    { id: 57, name: 'GitHub Actions', groupId: 56, groupName: 'GitHub', years: 1 },
    { id: 43, name: 'C#', years: 4 }
  ]
  data.skillGroups = [
    { name: 'GitHub', skills: data.skills.slice(0, 2) },
    { name: null, skills: [data.skills[2]] }
  ]
  const html = await ejs.renderFile(path.resolve('src', 'templates', 'portfolio.ejs'), data)
  const groupHeading = html.indexOf('<h5 class="font-weight-bold text-primary mt-4 mb-3">GitHub</h5>')
  const githubSkill = html.indexOf('<h6 class="font-weight-bold">GitHub</h6>')
  const actionsSkill = html.indexOf('<h6 class="font-weight-bold">GitHub Actions</h6>')

  assert.ok(groupHeading >= 0)
  assert.ok(groupHeading < githubSkill)
  assert.ok(githubSkill < actionsSkill)
  assert.equal((html.match(/<h5 class="font-weight-bold text-primary mt-4 mb-3">GitHub<\/h5>/g) || []).length, 1)
  assert.ok(html.includes('C#</h6>'))

  for (const page of ['full-resume', 'print-resume']) {
    const resumeHtml = await ejs.renderFile(path.resolve('src', 'templates', `${page}.ejs`), data)
    assert.match(resumeHtml, /<strong>GitHub<\/strong>[\s\S]*<li>GitHub<\/li>[\s\S]*<li>GitHub Actions<\/li>/)
  }

  const jobSkills = templateData('en', 'yug-neftegaz-1c-programmer')
  assert.ok(jobSkills.skillGroups.some(group =>
    group.name === '1C:Enterprise platform (versions 7.7-8.3)' &&
    group.skills.some(skill => skill.groupId === 21)
  ))
})

test('skill group dropdowns use the skill list as their reference source', () => {
  validateReferenceField({ name: 'groupId', reference: 'skill' })
  const dropdown = { dataset: { reference: 'skill' }, value: '' }
  assert.equal(readReferenceDropdown(dropdown, 92, 'groupId', true), undefined)
  assert.throws(() => readReferenceDropdown(dropdown, 92, 'groupId'), /Record 93, groupId: select a valid reference/)
})

test('certifications render translated titles and organization names', async () => {
  const selectedIds = datasets.portfolio.certification.slice()
  datasets.portfolio.certification.splice(0, datasets.portfolio.certification.length, ...certifications.map(item => item.id))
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
    datasets.portfolio.certification.splice(0, datasets.portfolio.certification.length, ...selectedIds)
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
  const selectedIds = datasets.portfolio.training.slice()
  datasets.portfolio.training.splice(0, datasets.portfolio.training.length, ...training.map(item => item.id))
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
    datasets.portfolio.training.splice(0, datasets.portfolio.training.length, ...selectedIds)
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

