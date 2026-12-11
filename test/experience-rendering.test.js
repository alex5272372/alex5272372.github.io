import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import ejs from 'ejs'
import templateData from '../src/templateData.js'
import { languages } from '../src/js/common.js'
import portfolioDataset from '../src/dataset/portfolio.json' with { type: 'json' }
import printResumeDataset from '../src/dataset/print-resume.json' with { type: 'json' }

const readDataFile = async name =>
  JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url))).data

const originalExperience = await readDataFile('experience')
const organizations = await readDataFile('organization')
const positions = await readDataFile('position')
const responsibilities = await readDataFile('responsibility')
const technologies = await readDataFile('technology')

test('experience positions, organizations and optional links render in both pages in each language', async () => {
  for (const language of Object.keys(languages)) {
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

