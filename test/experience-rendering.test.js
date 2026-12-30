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
import yugNeftegasDataset from '../src/dataset/yug-neftegaz-1c-programmer.json' with { type: 'json' }

const jobDatasetName = 'zentixsoft-full-stack'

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

test('Triumph Media Group project management includes 1C Document Management', () => {
  const responsibility = responsibilities.find(record => record.id === 40)
  assert.ok(responsibility.technologyId.includes(18))

  for (const [datasetName, dataset] of [
    ['full-resume', fullResumeDataset],
    ['yug-neftegaz-1c-programmer', yugNeftegasDataset]
  ]) {
    const experience = dataset.experience.find(item => item.experienceId === 17)
    const selected = experience.responsibility.find(item => item.responsibilityId === 40)
    assert.ok(selected.technologyId.includes(18), datasetName)

    const rendered = templateData('en', datasetName).experience.find(item => item.id === 17)
    const renderedResponsibility = rendered.responsibility.find(item => item.id === 40)
    assert.ok(renderedResponsibility.technology.some(item => item.name === '1C:Document Management'))
  }
})

test('data-exchange responsibilities include 1C Data Conversion 2.0', () => {
  const conversion = technologies.find(record => record.id === 15)
  const dataExchangeResponsibilities = [16, 21, 29, 41]

  assert.equal(conversion.name.en, '1C:Data Conversion 2.0')
  for (const responsibilityId of dataExchangeResponsibilities) {
    assert.ok(responsibilities.find(record => record.id === responsibilityId)
      .technologyId.includes(conversion.id))
  }

  for (const dataset of [fullResumeDataset, yugNeftegasDataset]) {
    for (const selected of dataset.experience.flatMap(item => item.responsibility)
      .filter(item => dataExchangeResponsibilities.includes(item.responsibilityId))) {
      assert.ok(selected.technologyId.includes(conversion.id))
    }
  }
})

test('warehouse accounting and import responsibilities include 1C Trade Management', () => {
  const tradeManagement = technologies.find(record => record.id === 47)
  const responsibilityIds = [37, 44]

  assert.equal(tradeManagement.name.en, '1C:Trade Management')
  for (const responsibilityId of responsibilityIds) {
    assert.ok(responsibilities.find(record => record.id === responsibilityId)
      .technologyId.includes(tradeManagement.id))
  }

  for (const dataset of [fullResumeDataset, yugNeftegasDataset]) {
    for (const selected of dataset.experience.flatMap(item => item.responsibility)
      .filter(item => responsibilityIds.includes(item.responsibilityId))) {
      assert.ok(selected.technologyId.includes(tradeManagement.id))
    }
  }
})

test('Yug-Neftegas dataset includes the Epicentr K experience', () => {
  const experience = templateData('en', 'yug-neftegaz-1c-programmer')
    .experience.find(item => item.id === 18)

  assert.equal(experience.organization.name, 'Epicentr K')
  assert.deepEqual(experience.responsibility.map(item => item.id), [42, 43, 44, 45, 73])
  assert.ok(experience.responsibility.find(item => item.id === 44)
    .technology.some(item => item.name === '1C:Trade Management'))
})

test('ZentixSoft dataset includes Trinetix Azure Functions and Python work', async () => {
  const data = templateData('en', jobDatasetName)
  const experience = data.experience.find(item => item.id === 23)
  const responsibility = experience.responsibility.find(item => item.id === 83)
  const html = await ejs.renderFile(path.resolve('src', 'templates', 'print-resume.ejs'), data)

  assert.equal(responsibility.name, 'Developing Azure Functions using Python')
  assert.deepEqual(responsibility.technology.map(item => item.name), ['Azure Functions', 'Python', 'MongoDB'])
  assert.ok(data.skills.some(item => item.name === 'Azure Functions'))
  assert.ok(data.skills.some(item => item.name === 'Python'))
  assert.ok(html.includes('Developing Azure Functions using Python'))
})

test('Trinetix Azure Functions work includes MongoDB in selected datasets', () => {
  const mongoDB = technologies.find(item => item.name.en === 'MongoDB')
  assert.ok(mongoDB)
  assert.ok(responsibilities.find(item => item.id === 83).technologyId.includes(mongoDB.id))
  assert.ok(skills.find(item => item.name.en === 'MongoDB').technologyId.includes(mongoDB.id))

  for (const dataset of ['full-resume', 'zentixsoft-full-stack', 'gt-protocol-full-stack', 'blackthorn-react-dotnet']) {
    const experience = templateData('en', dataset).experience.find(item => item.id === 23)
    const responsibility = experience.responsibility.find(item => item.id === 83)
    assert.ok(responsibility.technology.some(item => item.id === mongoDB.id), dataset)
  }
})

test('GT Protocol resume highlights supported Python, real-time and AI-tool experience', async () => {
  for (const language of Object.keys(languages)) {
    const data = templateData(language, 'gt-protocol-full-stack')
    const html = await ejs.renderFile(path.resolve('src', 'templates', 'print-resume.ejs'), data)
    const trinetix = data.experience.find(item => item.id === 23)
    const svitla = data.experience.find(item => item.id === 21)
    assert.ok(trinetix.responsibility.some(item => item.id === 83))
    assert.ok(svitla.responsibility.some(item => item.id === 60))
    assert.ok(data.skills.some(item => item.id === 103))
    assert.ok(data.summary[0].description.includes('GitHub Copilot'))
    assert.ok(html.includes('GitHub Copilot'))
  }
})

test('Blackthorn resume includes React, .NET and RabbitMQ experience', async () => {
  const data = templateData('en', 'blackthorn-react-dotnet')
  const trinetix = data.experience.find(item => item.id === 23)
  const svitla = data.experience.find(item => item.id === 21)
  const epicentr = data.experience.find(item => item.id === 18)
  const html = await ejs.renderFile(path.resolve('src', 'templates', 'print-resume.ejs'), data)

  assert.ok(trinetix.responsibility.some(item => item.technology.some(tech => tech.name === '.NET')))
  assert.ok(svitla.responsibility.some(item => item.technology.some(tech => tech.name === 'React.js')))
  assert.ok(epicentr.responsibility.some(item => item.technology.some(tech => tech.name === 'RabbitMQ')))
  assert.ok(html.includes('RabbitMQ'))
})

test('Trinetix application development includes Entity Framework', () => {
  const entityFramework = technologies.find(item => item.name.en === 'Entity Framework')
  assert.ok(entityFramework)
  assert.ok(responsibilities.find(item => item.id === 68).technologyId.includes(entityFramework.id))

  for (const dataset of ['portfolio', 'print-resume', 'full-resume', 'blackthorn-react-dotnet']) {
    const experience = templateData('en', dataset).experience.find(item => item.id === 23)
    const responsibility = experience.responsibility.find(item => item.id === 68)
    assert.ok(responsibility.technology.some(item => item.id === entityFramework.id), dataset)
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
        if (page === 'full-resume') {
          const dates = `${data.formatDate(item.startDate, true)} - ${data.formatDate(item.endDate, true)}`
          assert.ok(html.includes(dates), `${page} ${language}: full experience dates`)
        }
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

