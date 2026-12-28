import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import portfolio from '../src/dataset/portfolio.json' with { type: 'json' }
import printResume from '../src/dataset/print-resume.json' with { type: 'json' }
import { languages } from '../src/js/common.js'

const readDataFile = async name =>
  JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url))).data

test('dataset sections match data file names', async () => {
  const dataFiles = new Set((await readdir(new URL('../src/data/', import.meta.url))).filter(name => name.endsWith('.json')))
  const allowedFieldTypes = new Set(['text', 'date', 'number', 'boolean', 'enum', 'reference', 'multilingual'])
  for (const file of dataFiles) {
    const { data, fields } = JSON.parse(await readFile(new URL(file, new URL('../src/data/', import.meta.url))))
    assert.ok(Array.isArray(data), `${file} data must be an array`)
    assert.ok(Array.isArray(fields), `${file} fields must be an array`)
    const fieldNames = new Set()
    for (const field of fields) {
      assert.equal(typeof field.name, 'string', `${file} field name`)
      assert.equal(typeof field.label, 'string', `${file} field label`)
      assert.ok(allowedFieldTypes.has(field.type), `${file} field type: ${field.type}`)
      assert.ok(Number.isFinite(field.width) && field.width > 0, `${file} field width`)
      if (field.name === 'id') assert.equal(field.width, 6, `${file} ID field width`)
      if (field.type === 'reference') {
        assert.equal(typeof field.reference, 'string', `${file} reference field source`)
        assert.ok(dataFiles.has(`${field.reference}.json`), `${file} unknown reference source: ${field.reference}`)
        if (Object.hasOwn(field, 'multiple')) {
          assert.equal(typeof field.multiple, 'boolean', `${file} reference multiplicity`)
        }
        if (Object.hasOwn(field, 'optional')) {
          assert.equal(typeof field.optional, 'boolean', `${file} reference optionality`)
        }
        const referenceIds = new Set((await readDataFile(field.reference)).map(record => record.id))
        for (const record of data) {
          if (!Object.hasOwn(record, field.name)) continue
          const values = field.multiple ? record[field.name] : [record[field.name]]
          assert.ok(Array.isArray(values), `${file} ${field.name} must be an array`)
          for (const id of values) {
            assert.ok(referenceIds.has(id), `${file} ${field.name} has unknown ID ${id}`)
          }
        }
      }
      assert.ok(!fieldNames.has(field.name), `${file} duplicate field: ${field.name}`)
      fieldNames.add(field.name)
    }
    for (const record of data) {
      for (const name of Object.keys(record)) assert.ok(fieldNames.has(name), `${file} missing grid field ${name}`)
    }
  }
  for (const dataset of [portfolio, printResume]) {
    assert.equal(typeof dataset.name, 'string')
    assert.equal(typeof dataset.template, 'string')
    for (const section of Object.keys(dataset)) {
      if (!['name', 'template', 'language'].includes(section)) {
        const source = section === 'summaryId' ? 'summary' : section
        assert.ok(dataFiles.has(`${source}.json`), `No data file for dataset section ${section}`)
        if (section === 'summaryId') {
          const summaries = await readDataFile(source)
          assert.ok(summaries.some(record => record.id === dataset[section]), `Unknown summary ID ${dataset[section]}`)
        }
      }
    }
    for (const item of dataset.language) assert.ok(Object.hasOwn(languages, item.code), `Unknown locale ${item.code}`)
  }
})

test('data records no longer contain state fields', async () => {
  const directory = new URL('../src/data/', import.meta.url)
  const files = (await readdir(directory))
    .filter(name => name.endsWith('.json'))
    .map(name => name.slice(0, -'.json'.length))
  for (const name of files) {
    for (const record of await readDataFile(name)) {
      assert.ok(!Object.hasOwn(record, 'state'), `${name}.json`)
    }
  }
})

test('training organization reference is optional', async () => {
  const training = JSON.parse(await readFile(new URL('../src/data/training.json', import.meta.url)))
  assert.equal(training.fields.find(field => field.name === 'organizationId').optional, true)
})

test('data files contain no title keys', async () => {
  const directory = new URL('../src/data/', import.meta.url)
  const checkKeys = (value, file) => {
    if (!value || typeof value !== 'object') return
    assert.ok(!Object.hasOwn(value, 'title'), file)
    Object.values(value).forEach(item => checkKeys(item, file))
  }
  for (const file of (await readdir(directory)).filter(name => name.endsWith('.json'))) {
    checkKeys(JSON.parse(await readFile(new URL(file, directory))), file)
  }
})

