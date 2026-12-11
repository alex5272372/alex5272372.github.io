import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import ejs from 'ejs'
import templateData from '../src/templateData.js'
import { languages } from '../src/js/common.js'

const readDataFile = async name =>
  JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url))).data

const education = await readDataFile('education')
const organizations = await readDataFile('organization')
const qualifications = await readDataFile('qualification')

test('education qualifications and organizations render in both pages in each language', async () => {
  for (const language of Object.keys(languages)) {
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

