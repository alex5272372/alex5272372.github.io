import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveDataset } from '../src/templateData.js'

test('dataset references are validated and preserve their order', () => {
  const sources = {
    experience: [{ id: 1 }, { id: 2 }],
    language: [{ code: 'en' }, { code: 'ua' }]
  }
  const dataset = {
    name: 'Example',
    template: 'portfolio',
    experience: [
      { experienceId: 2, responsibilityId: [2], technologyId: [3] },
      { experienceId: 1, responsibilityId: [], technologyId: [] }
    ],
    language: [{ code: 'ua', level: 'fluent' }]
  }
  assert.deepEqual(resolveDataset(dataset, sources), {
    experience: [
      { id: 2, responsibilityId: [2], technologyId: [3] },
      { id: 1, responsibilityId: [], technologyId: [] }
    ],
    language: [{ code: 'ua', level: 'fluent' }]
  })

  test('experience datasets inherit responsibility and technology defaults', () => {
    const defaults = {
      experience: [{
        id: 23,
        responsibilityId: [68],
        technologyId: [41]
      }]
    }
    assert.deepEqual(resolveDataset(
      { experience: [{ experienceId: 23 }] },
      defaults
    ), {
      experience: [{
        id: 23,
        responsibilityId: [68],
        technologyId: [41]
      }]
    })
  })
  assert.throws(() => resolveDataset({ ...dataset, experience: [{ experienceId: 3 }] }, sources), /Unknown identifier/)
  assert.throws(() => resolveDataset({
    ...dataset,
    experience: [{ experienceId: 1 }, { experienceId: 1 }]
  }, sources), /Duplicate identifier/)
  assert.throws(() => resolveDataset({ ...dataset, experience: [1] }, sources), /Expected experience object/)
  assert.throws(() => resolveDataset({ language: ['en'] }, sources), /Missing identifier array/)
  assert.throws(() => resolveDataset({ ...dataset, extra: [] }, sources), /Unknown dataset section/)
  assert.throws(() => resolveDataset({ ...dataset, languages: ['en'] }, sources), /Unknown dataset section: languages/)
  assert.throws(() => resolveDataset(dataset, { ...sources, experience: [{ id: 1 }, { id: 1 }] }), /duplicate identifier/)
})

