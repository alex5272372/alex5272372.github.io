import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import ejs from 'ejs'
import templateData from '../src/templateData.js'
import { languages } from '../src/js/common.js'
import portfolioDataset from '../src/dataset/portfolio.json' with { type: 'json' }
import printResumeDataset from '../src/dataset/print-resume.json' with { type: 'json' }
import fullResumeDataset from '../src/dataset/full-resume.json' with { type: 'json' }

const readDataFile = async name =>
  JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url))).data

const originalExperience = await readDataFile('experience')
const organizations = await readDataFile('organization')
const positions = await readDataFile('position')
const responsibilities = await readDataFile('responsibility')
const outcomes = await readDataFile('outcome')
const technologies = await readDataFile('technology')
const skills = await readDataFile('skill')

test('previously removed warehouse efficiency outcome is retained', () => {
  assert.ok(outcomes.some(record => record.name.en === 'increasing efficiency by 50%'))
})

test('full resume contains every experience and responsibility in reverse chronological order', () => {
  assert.deepEqual(
    fullResumeDataset.experience.map(item => item.experienceId),
    originalExperience.map(item => item.id).reverse()
  )

  const selectedById = new Map(fullResumeDataset.experience.map(item => [item.experienceId, item]))
  for (const item of originalExperience) {
    assert.deepEqual(
      selectedById.get(item.id).responsibility.map(responsibility => responsibility.responsibilityId),
      item.responsibilityId
    )
  }
})

test('full resume retains selected skills and adds skills linked to responsibility technologies', () => {
  const selectedSkillIds = new Set(fullResumeDataset.skill)
  const responsibilityTechnologyIds = new Set(
    fullResumeDataset.experience.flatMap(experience =>
      experience.responsibility.flatMap(responsibility => responsibility.technologyId)
    )
  )
  const relevantSkills = skills.filter(skill =>
    skill.technologyId.some(id => responsibilityTechnologyIds.has(id))
  )

  assert.ok(portfolioDataset.skill.every(id => selectedSkillIds.has(id)))
  assert.ok(relevantSkills.every(skill => selectedSkillIds.has(skill.id)))
})

test('frontend responsibility defaults to React while datasets retain Vue and Ext', () => {
  const responsibility = responsibilities.find(record => record.id === 50)
  assert.equal(responsibility.name.en, 'Developing frontend components')
  assert.deepEqual(responsibility.technologyId, [26, 29])

  for (const dataset of [portfolioDataset, printResumeDataset, fullResumeDataset]) {
    const selected = new Map(dataset.experience.flatMap(item => item.responsibility)
      .map(item => [item.responsibilityId, item.technologyId]))
    assert.deepEqual(selected.get(50), [26, 33, 34])
  }
})

test('Trinetix task management uses Azure DevOps in each dataset', () => {
  const experience = originalExperience.find(record => record.id === 23)
  const responsibility = responsibilities.find(record => record.id === 51)
  const azureDevOps = technologies.find(record => record.name.en === 'Azure DevOps')

  assert.ok(experience.responsibilityId.includes(responsibility.id))
  assert.equal(azureDevOps.name.en, 'Azure DevOps')
  for (const dataset of [portfolioDataset, printResumeDataset, fullResumeDataset]) {
    const selected = dataset.experience.find(record => record.experienceId === experience.id)
      .responsibility.find(record => record.responsibilityId === responsibility.id)
    assert.deepEqual(selected.technologyId, [azureDevOps.id])
  }
})

test('experience positions, organizations and optional links render in every dataset and language', async () => {
  for (const language of Object.keys(languages)) {
    for (const page of ['portfolio', 'print-resume', 'full-resume']) {
      const data = templateData(language, page)
      const html = await ejs.renderFile(path.resolve('src', 'templates', `${page}.ejs`), data)
      const dataset = {
        portfolio: portfolioDataset,
        'print-resume': printResumeDataset,
        'full-resume': fullResumeDataset
      }[page]
      assert.equal(data.experience.length, dataset.experience.length)
      for (const item of data.experience) {
        const source = originalExperience.find(record => record.id === item.id)
        const datasetRecord = dataset.experience.find(record => record.experienceId === item.id)
        const organization = organizations.find(record => record.id === source.organizationId)
        const position = positions.find(record => record.id === source.positionId)
        assert.deepEqual(item.responsibility.map(record => record.id),
          datasetRecord.responsibility.map(record => record.responsibilityId))
        for (const [index, reference] of datasetRecord.responsibility.entries()) {
          const responsibility = item.responsibility[index]
          const expected = responsibilities.find(record => record.id === reference.responsibilityId).name[language]
          const outcome = reference.outcomeId
            ? outcomes.find(record => record.id === reference.outcomeId).name[language]
            : undefined
          const expectedTechnologies = reference.technologyId.map(id => {
            const name = technologies.find(record => record.id === id).name
            return typeof name === 'string' ? name : name[language]
          })
          assert.equal(responsibility.name, expected)
          assert.equal(responsibility.outcome?.name, outcome)
          assert.deepEqual(responsibility.technologyId, reference.technologyId)
          assert.deepEqual(responsibility.technology.map(record => record.name), expectedTechnologies)
          const technologyText = expectedTechnologies.length ? ` (${expectedTechnologies.join(', ')})` : ''
          const text = `${expected}${technologyText}${outcome ? `, ${outcome}` : ''}`
          assert.ok(html.includes(`<li>${ejs.escapeXML(text)}</li>`), `${page} ${language}: ${text}`)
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
      for (const item of data.experience.filter(record => !record.endDate)) {
        assert.equal(Object.hasOwn(originalExperience.find(record => record.id === item.id), 'ongoing'), false)
        const startDate = page === 'portfolio'
          ? data.formatDate(item.startDate)
          : item.startDate.slice(0, 4)
        assert.ok(html.includes(`${startDate} - ${data.text.present}`), `${page} ${language}: ongoing date`)
      }
    }
  }
  assert.deepEqual(portfolioDataset.experience, printResumeDataset.experience)
})

