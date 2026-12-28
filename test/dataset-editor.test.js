import assert from 'node:assert/strict'
import test from 'node:test'
import portfolio from '../src/dataset/portfolio.json' with { type: 'json' }
import printResume from '../src/dataset/print-resume.json' with { type: 'json' }
import {
  datasetSectionDefinitions, datasetTemplateOptions, validateDataset
} from '../src/js/dataset-editor-model.js'

test('dataset editor accepts the current datasets', () => {
  assert.doesNotThrow(() => validateDataset(portfolio))
  assert.doesNotThrow(() => validateDataset(printResume))
})

test('dataset editor rejects duplicate and unknown section IDs', () => {
  assert.throws(() => validateDataset({ ...portfolio, project: [1, 1] }), /duplicate ID/)
  assert.throws(() => validateDataset({ ...portfolio, project: [999999] }), /unknown ID/)
  assert.throws(() => validateDataset({ ...portfolio, summaryId: 999999 }), /summaryId must reference a valid summary ID/)
  assert.throws(() => validateDataset({ ...portfolio, personalInfo: [] }), /Unknown dataset section: personalInfo/)
})

test('dataset editor validates the optional dataset name', () => {
  assert.doesNotThrow(() => validateDataset({ ...portfolio, name: 'Custom dataset' }))
  assert.doesNotThrow(() => validateDataset(Object.fromEntries(
    Object.entries(portfolio).filter(([key]) => key !== 'name')
  )))
  assert.throws(() => validateDataset({ ...portfolio, name: '  ' }), /non-empty string/)
  assert.throws(() => validateDataset({ ...portfolio, name: 42 }), /non-empty string/)
})

test('dataset editor validates supported template names', () => {
  assert.ok(datasetTemplateOptions.some(option => option.value === 'portfolio'))
  assert.ok(datasetTemplateOptions.some(option => option.value === 'print-resume'))
  assert.doesNotThrow(() => validateDataset({ ...portfolio, template: 'portfolio' }))
  assert.throws(() => validateDataset({ ...portfolio, template: 'portfolio.ejs' }), /Unknown dataset template/)
})

test('dataset editor validates experience references and language selections', () => {
  assert.throws(() => validateDataset({
    ...portfolio,
    experience: [{ experienceId: 23, responsibility: [{ responsibilityId: 999999, technologyId: [] }] }]
  }), /unknown responsibility ID/)
  assert.throws(() => validateDataset({
    ...portfolio,
    experience: [{ experienceId: 23, responsibility: [{ responsibilityId: 68, outcomeId: 999999, technologyId: [] }] }]
  }), /unknown outcome ID/)
  assert.throws(() => validateDataset({
    ...portfolio,
    experience: [{ experienceId: 23, responsibility: [{ responsibilityId: 68, technologyId: [999999] }] }]
  }), /technologyId contains an unknown ID/)
  assert.throws(() => validateDataset({
    ...portfolio,
    experience: [{ experienceId: 23, responsibility: [{ responsibilityId: 68, technologyId: [41, 41] }] }]
  }), /technologyId contains a duplicate ID/)
  assert.throws(() => validateDataset({
    ...portfolio,
    experience: [{ experienceId: 23, responsibility: [
      { responsibilityId: 68, technologyId: [] }, { responsibilityId: 68, technologyId: [] }
    ] }]
  }), /repeats responsibility ID/)
  assert.throws(() => validateDataset({
    ...portfolio,
    experience: [{ experienceId: 23, responsibility: [], technologyId: [] }]
  }), /unsupported fields/)
  assert.throws(() => validateDataset({
    ...portfolio,
    language: [{ code: 'xx', level: 'B2' }]
  }), /unknown language code/)
  assert.throws(() => validateDataset({
    ...portfolio,
    language: [{ code: 'en', level: 'B2', extra: true }]
  }), /unsupported fields/)
})

test('dataset editor exposes labeled options from the source records', () => {
  const projectOptions = datasetSectionDefinitions.project.options
  assert.ok(projectOptions.some(option => option.value === 1 && option.label.includes('Hireterra')))
  assert.ok(datasetSectionDefinitions.experience.responsibilities.some(option => option.value === 68))
  assert.equal(datasetSectionDefinitions.experience.outcome.optional, true)
  assert.ok(datasetSectionDefinitions.experience.outcome.options.some(option => option.value === 4))
})
