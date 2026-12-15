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
const personalInfo = await readDataFile('personalInfo')

test('summary titles render from localized positions in every dataset', async () => {
  for (const language of Object.keys(languages)) {
    for (const page of ['portfolio', 'print-resume', 'full-resume']) {
      const data = templateData(language, page)
      const html = await ejs.renderFile(path.resolve('src', 'templates', `${page}.ejs`), data)
      for (const item of data.summary) {
        assert.ok(html.includes(ejs.escapeXML(item.position.name)), `${page} ${language}: ${item.position.name}`)
      }
    }
  }
})

test('summary personal information references resolve and render in every template', async () => {
  for (const language of Object.keys(languages)) {
    for (const page of ['portfolio', 'print-resume', 'full-resume']) {
      const data = templateData(language, page)
      const summary = data.summary[0]
      assert.equal(summary.firstName.value, personalInfo.find(item => item.id === summary.firstNameId).value[language])
      assert.equal(summary.lastName.value, personalInfo.find(item => item.id === summary.lastNameId).value[language])
      const fullName = `${summary.firstName.value} ${summary.lastName.value}`
      assert.equal(fullName, [
        personalInfo.find(item => item.id === summary.firstNameId).value[language],
        personalInfo.find(item => item.id === summary.lastNameId).value[language]
      ].join(' '))
      assert.ok(!Object.hasOwn(summary, 'name'))
      assert.equal(summary.address.id, summary.addressId)
      assert.equal(summary.email.id, summary.emailId)
      assert.deepEqual(summary.employmentOptionId, [10, 12, 11])
      assert.deepEqual(summary.employmentOption.map(item => item.value), [
        10,
        12,
        11
      ].map(id => personalInfo.find(item => item.id === id).value[language]))
      assert.deepEqual(summary.phone.map(item => item.id), summary.phoneId)
      assert.deepEqual(summary.phone.map(item => item.value), ['+380675272372', '+359896859583'])

      const html = await ejs.renderFile(path.resolve('src', 'templates', `${page}.ejs`), data)
      if (page === 'portfolio') {
        assert.ok(html.includes(ejs.escapeXML(summary.firstName.value)), `${page} ${language}: first name`)
        assert.ok(html.includes(ejs.escapeXML(summary.lastName.value)), `${page} ${language}: last name`)
        const about = html.slice(html.indexOf('id="about"'), html.indexOf('<!-- About End -->'))
        assert.equal((about.match(/<h6>/g) || []).length, 6)
        assert.ok(about.includes(`${ejs.escapeXML(data.text.personalFields.name)}:`))
        assert.ok(about.includes(ejs.escapeXML(fullName)))
        assert.ok(about.includes(`${ejs.escapeXML(data.text.personalFields.employmentOption)}:`))
        assert.ok(about.includes(ejs.escapeXML(summary.employmentOption.map(item => item.value).join(', '))))
        assert.ok(about.includes(`${ejs.escapeXML(data.text.personalFields.phone)}:`))
        assert.ok(about.includes(ejs.escapeXML(summary.phone.map(item => item.value).join(', '))))
      } else {
        assert.ok(html.includes(ejs.escapeXML(fullName)), `${page} ${language}: full name`)
      }
    }
  }
})

test('education qualifications and organizations render in both pages in each language', async () => {
  for (const language of Object.keys(languages)) {
    for (const page of ['portfolio', 'print-resume']) {
      const data = templateData(language, page)
      const html = await ejs.renderFile(path.resolve('src', 'templates', `${page}.ejs`), data)
      for (const item of data.summary) {
        assert.ok(html.includes(ejs.escapeXML(item.position.name)), `${page} ${language}: ${item.position.name}`)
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

