import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { resolveReferences } from '../src/templateData.js'

const readDataFile = async name =>
  JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url))).data

const certifications = await readDataFile('certification')
const qualifications = await readDataFile('qualification')
const education = await readDataFile('education')
const originalExperience = await readDataFile('experience')
const organizations = await readDataFile('organization')
const personalInfo = await readDataFile('personalInfo')
const positions = await readDataFile('position')
const responsibilities = await readDataFile('responsibility')
const summaries = await readDataFile('summary')
const technologies = await readDataFile('technology')
const skills = await readDataFile('skill')

test('every summary links personal information by type', () => {
  const fields = [
    ['firstName', 'firstNameId'],
    ['lastName', 'lastNameId'],
    ['address', 'addressId'],
    ['birthday', 'birthdayId'],
    ['email', 'emailId'],
    ['employmentOption', 'employmentOptionId', true],
    ['phone', 'phoneId', true]
  ]

  assert.equal(summaries.length, 5)
  assert.deepEqual(personalInfo.map(item => item.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  for (const summary of summaries) {
    assert.equal(summary.addressId, 4)
    assert.equal(summary.emailId, 7)
    for (const [type, field, multiple = false] of fields) {
      const ids = multiple ? summary[field] : [summary[field]]
      assert.ok(Array.isArray(ids), `summary ${summary.id} ${field} must be an array`)
      assert.ok(ids.length, `summary ${summary.id} ${field} must not be empty`)
      for (const id of ids) {
        assert.equal(personalInfo.find(item => item.id === id)?.type, type, `summary ${summary.id} ${field}`)
      }
    }
  }
})

test('references are resolved and validated', () => {
  const resolvedCertifications = resolveReferences(certifications, qualifications, 'qualification', 'certification')
  assert.deepEqual(resolvedCertifications.map(item => item.qualification.id), certifications.map(item => item.qualificationId))
  assert.equal(certifications.find(item => item.id === 4).qualificationId, 1)
  for (const [section, records] of [['education', education], ['experience', originalExperience], ['certification', certifications]]) {
    const resolved = resolveReferences(records, organizations, 'organization', section)
    assert.deepEqual(resolved.map(item => item.organization.id), records.map(item => item.organizationId))
    assert.ok(records.every(item => Number.isInteger(item.organizationId) && !Object.hasOwn(item, 'institution') && !Object.hasOwn(item, 'company')))
    assert.throws(() => resolveReferences([{ id: 8, organizationId: 99 }], organizations, 'organization', section),
      new RegExp(`Unknown organization identifier in ${section} 8: 99`))
  }
  assert.ok(originalExperience.every(item =>
    Array.isArray(item.responsibilityId) && !Object.hasOwn(item, 'technologyId')
  ))
  assert.ok(responsibilities.every(item => Array.isArray(item.technologyId)))
  const resolvedResponsibilities = resolveReferences(
    originalExperience, responsibilities, 'responsibility', 'experience', { multiple: true }
  )
  const resolvedTechnologies = resolveReferences(
    responsibilities, technologies, 'technology', 'responsibility', { multiple: true }
  )
  assert.deepEqual(
    resolvedResponsibilities.map(item => item.responsibility.map(reference => reference.id)),
    originalExperience.map(item => item.responsibilityId)
  )
  assert.deepEqual(
    resolvedTechnologies.map(item => item.technology.map(reference => reference.id)),
    responsibilities.map(item => item.technologyId)
  )
  assert.ok(skills.every(item => Array.isArray(item.technologyId)))
  const resolvedSkillTechnologies = resolveReferences(
    skills, technologies, 'technology', 'skill', { multiple: true }
  )
  assert.deepEqual(
    resolvedSkillTechnologies.map(item => item.technology.map(reference => reference.id)),
    skills.map(item => item.technologyId)
  )
  assert.deepEqual(responsibilities.find(item => item.id === 51).technologyId, [21])
  for (const [name, references] of [['organization', organizations], ['qualification', qualifications], ['position', positions]]) {
    assert.throws(() => resolveReferences([], [{ id: 1 }, { id: 1 }], name, 'test'), /duplicate identifier/)
    assert.throws(() => resolveReferences([], [{}], name, 'test'), /Missing or duplicate identifier/)
    assert.throws(() => resolveReferences([{ id: 8 }], references, name, 'test'), /Unknown .* identifier in test 8: undefined/)
    assert.throws(() => resolveReferences([{ id: 8, [`${name}Id`]: null }], references, name, 'test', { optional: true }), /Unknown .* identifier in test 8: null/)
  }
  assert.deepEqual(resolveReferences([{ id: 8 }], organizations, 'organization', 'training', { optional: true }), [{ id: 8 }])
  assert.throws(() => resolveReferences([{ id: 8, qualificationId: 99 }], qualifications, 'qualification', 'certification'),
    /Unknown qualification identifier in certification 8: 99/)
})

test('responsibility references preserve order and validate arrays', () => {
  const options = { multiple: true }
  const refs = [{ id: 1, name: 'First' }, { id: 2, name: 'Second' }]
  const result = resolveReferences([{ id: 8, responsibilityId: [2, 1] }, { id: 9, responsibilityId: [] }], refs, 'responsibility', 'experience', options)
  assert.deepEqual(result.map(item => item.responsibility.map(value => value.name)), [['Second', 'First'], []])
  assert.throws(() => resolveReferences([{ id: 8, responsibilityId: [3] }], refs, 'responsibility', 'experience', options),
    /Unknown responsibility identifier in experience 8: 3/)
  for (const value of [undefined, null, 1]) {
    assert.throws(() => resolveReferences([{ id: 8, responsibilityId: value }], refs, 'responsibility', 'experience', options),
      /Expected responsibilityId array in experience 8/)
  }
})

