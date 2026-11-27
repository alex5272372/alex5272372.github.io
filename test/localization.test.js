import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import ejs from 'ejs'
import templateData from '../src/templateData.js'
import { locales, pagePath } from '../src/translations.js'

const originalExperience = JSON.parse(await readFile(new URL('../src/data/experience.json', import.meta.url)))

test('localized data keeps main records and selects translated fields', () => {
  for (const language of Object.keys(locales)) {
    const data = templateData(language)
    const source = originalExperience.find(item => item.id === data.experience[0].id)
    assert.equal(data.experience[0].title, source.title[language])
    assert.deepEqual(
      data.experience.map(item => item.id).sort((a, b) => a - b),
      originalExperience.filter(item => item.state === 'main').map(item => item.id).sort((a, b) => a - b)
    )
  }
  assert.throws(() => templateData('unknown'), /Unsupported language/)
})

test('each localized page links to the same page in all languages', async () => {
  for (const language of Object.keys(locales)) {
    const data = templateData(language)
    for (const page of ['index', 'print-resume']) {
      const html = await ejs.renderFile(path.resolve('src', `${page}.ejs`), data)
      assert.match(html, new RegExp(`<html lang="${locales[language].htmlLang}">`))
      assert.ok(html.includes('class="language-flag"'))
      assert.ok(html.includes(data.text.printResume))
      for (const code of Object.keys(locales)) {
        assert.ok(html.includes(`href="${pagePath(page, code)}"`), `${page} ${language}: ${code}`)
      }
      if (page === 'index') {
        assert.doesNotMatch(html, /<nav\b/)
        assert.ok(html.includes(`href="${pagePath('print-resume', language)}"`))
        assert.ok(html.includes(data.experience[0].responsibilities[0]))
      }
    }
  }
})
