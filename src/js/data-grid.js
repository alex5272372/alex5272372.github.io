import {
  configureReferenceDropdown,
  readReferenceDropdown,
  validateReferenceField
} from './reference-dropdown.js'
import { languages } from './common.js'

const supportedFieldTypes = new Set(['text', 'date', 'number', 'boolean', 'enum', 'reference', 'multilingual'])

const blankValue = value => {
  if (typeof value === 'string') return ''
  if (typeof value === 'number' || value === null) return null
  if (typeof value === 'boolean') return false
  if (Array.isArray(value)) return []
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, blankValue(item)]))
  }
  return null
}

const errorMessage = error => error instanceof Error ? error.message : String(error)

export default function createDataGrid({ grid, gridWrap, addRecordButton, setStatus, onChange }) {
  let records = []
  let fields = []
  let fieldTemplates = new Map()
  let nextId = 1

  const clear = () => {
    records = []
    fields = []
    fieldTemplates = new Map()
    nextId = 1
    grid.tHead.replaceChildren()
    grid.tBodies[0].replaceChildren()
    gridWrap.hidden = true
    addRecordButton.disabled = true
  }

  const createMultilingualEditor = (value, recordIndex, field) => {
    const template = document.querySelector('#multilingual-field-template')
    if (!template) throw new Error('The multilingual field template is missing.')

    const editor = template.content.firstElementChild.cloneNode(true)
    for (const [code, language] of Object.entries(languages)) {
      const input = editor.querySelector(`[data-language="${code}"]`)
      input.value = value?.[code] ?? ''
      input.setAttribute('aria-label', `Record ${recordIndex + 1}, ${field.label} (${language.label})`)
    }

    return editor
  }

  const editorFor = (value, present, recordIndex, field) => {
    const type = field.type
    const multilingual = type === 'multilingual'
    const editor = multilingual
      ? createMultilingualEditor(value, recordIndex, field)
      : document.createElement(
        type === 'boolean' || type === 'enum' || type === 'reference' ? 'select' : 'input'
      )

    if (type === 'text' || type === 'date' || type === 'number') {
      editor.type = type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'
      if (type === 'number') editor.step = 'any'
    } else if (type === 'boolean') {
      for (const optionValue of ['true', 'false']) {
        const option = document.createElement('option')
        option.value = optionValue
        option.textContent = optionValue
        editor.append(option)
      }
    } else if (type === 'enum') {
      const placeholder = document.createElement('option')
      placeholder.value = ''
      placeholder.textContent = 'Select...'
      editor.append(placeholder)

      const options = new Set(records
        .map(record => record[field.name])
        .filter(optionValue => typeof optionValue === 'string'))
      for (const optionValue of options) {
        const option = document.createElement('option')
        option.value = optionValue
        option.textContent = optionValue
        editor.append(option)
      }
    } else if (type === 'reference') {
      configureReferenceDropdown(editor, field)
    }

    editor.classList.add('data-editor-cell')
    editor.dataset.field = field.name
    editor.dataset.type = multilingual ? 'multilingual' : type
    editor.dataset.present = String(present)
    editor.style.width = `${field.width}rem`
    if (type === 'reference') editor.dataset.reference = field.reference
    if (field.name === 'id') editor.readOnly = true
    if (!multilingual) {
      editor.setAttribute('aria-label', `Record ${recordIndex + 1}, ${field.label}`)
      editor.value = present && value !== null
        ? String(value)
        : type === 'boolean' ? 'false' : ''
    }

    const markDirty = () => {
      editor.dataset.dirty = 'true'
      onChange()
      setStatus('Unsaved changes.')
    }
    editor.addEventListener('input', markDirty)
    editor.addEventListener('change', markDirty)

    return editor
  }

  const readGrid = () => Array.from(grid.tBodies[0].rows, (row, recordIndex) => {
    const entries = []
    for (const editor of row.querySelectorAll('[data-field]')) {
      const value = editor.value
      const field = editor.dataset.field
      const present = editor.dataset.present === 'true'
      if (!present && editor.dataset.dirty !== 'true') continue

      if (editor.dataset.type === 'multilingual') {
        const value = Object.fromEntries(Object.keys(languages).map(code => [
          code,
          editor.querySelector(`[data-language="${code}"]`).value
        ]))
        entries.push([field, value])
        continue
      }
      if (editor.dataset.type === 'text' || editor.dataset.type === 'date') {
        entries.push([field, value])
        continue
      }
      if (editor.dataset.type === 'reference') {
        entries.push([field, readReferenceDropdown(editor, recordIndex, field)])
        continue
      }
      if (editor.dataset.type === 'number') {
        const parsed = Number(value)
        if (value.trim() === '' || !Number.isFinite(parsed)) {
          throw new Error(`Record ${recordIndex + 1}, ${field}: expected a number.`)
        }
        entries.push([field, parsed])
        continue
      }
      if (editor.dataset.type === 'boolean') {
        entries.push([field, editor.value === 'true'])
        continue
      }
      if (editor.dataset.type === 'enum') {
        if (!editor.value) {
          throw new Error(`Record ${recordIndex + 1}, ${field}: select a valid value.`)
        }
        entries.push([field, editor.value])
        continue
      }
      throw new Error(`Record ${recordIndex + 1}, ${field}: unsupported field type.`)
    }
    return Object.fromEntries(entries)
  })

  const syncGrid = () => {
    try {
      records = readGrid()
      return true
    } catch (error) {
      setStatus(errorMessage(error), true)
      return false
    }
  }

  const render = () => {
    const head = grid.tHead
    const body = grid.tBodies[0]
    head.replaceChildren()
    body.replaceChildren()

    const headerRow = document.createElement('tr')

    for (const field of fields) {
      const header = document.createElement('th')
      header.scope = 'col'
      const label = document.createElement('span')
      label.textContent = field.label
      header.append(label)
      headerRow.append(header)
    }

    const actionHeader = document.createElement('th')
    actionHeader.scope = 'col'
    actionHeader.textContent = 'Actions'
    headerRow.append(actionHeader)
    head.append(headerRow)

    records.forEach((record, recordIndex) => {
      const row = document.createElement('tr')

      for (const field of fields) {
        const cell = document.createElement('td')
        cell.append(editorFor(record[field.name], Object.hasOwn(record, field.name), recordIndex, field))
        row.append(cell)
      }

      const actionCell = document.createElement('td')
      const removeRecordButton = document.createElement('button')
      removeRecordButton.type = 'button'
      removeRecordButton.className = 'data-editor-remove-record'
      removeRecordButton.setAttribute('aria-label', `Remove record ${recordIndex + 1}`)
      const removeIcon = document.createElement('i')
      removeIcon.className = 'fa fa-trash'
      removeIcon.setAttribute('aria-hidden', 'true')
      removeRecordButton.append(removeIcon)
      removeRecordButton.addEventListener('click', () => {
        if (!syncGrid()) return
        records.splice(recordIndex, 1)
        onChange()
        render()
        setStatus(`Removed record ${recordIndex + 1}. Save to keep this change.`)
      })
      actionCell.append(removeRecordButton)
      row.append(actionCell)
      body.append(row)
    })

    gridWrap.hidden = false
    addRecordButton.disabled = false
  }

  const load = loaded => {
    if (!loaded || typeof loaded !== 'object' || Array.isArray(loaded) ||
      !Array.isArray(loaded.data) || !Array.isArray(loaded.fields)) {
      throw new Error('The selected JSON file must contain data and fields arrays.')
    }
    if (loaded.data.some(record =>
      !record || typeof record !== 'object' || Array.isArray(record)
    )) {
      throw new Error('The data property must contain an array of objects.')
    }

    const fieldNames = new Set()
    for (const field of loaded.fields) {
      if (!field || typeof field !== 'object' ||
        typeof field.name !== 'string' || !field.name ||
        typeof field.label !== 'string' || !field.label ||
        !Number.isFinite(field.width) || field.width <= 0 ||
        !supportedFieldTypes.has(field.type)) {
        throw new Error('Each field must have a name, label, and supported type.')
      }
      if (field.type === 'reference') {
        validateReferenceField(field)
      }
      if (fieldNames.has(field.name)) throw new Error(`Duplicate grid field: ${field.name}`)
      fieldNames.add(field.name)
    }
    for (const record of loaded.data) {
      const unknownFields = Object.keys(record).filter(field => !fieldNames.has(field))
      if (unknownFields.length) {
        throw new Error(`No grid field configured for: ${unknownFields.join(', ')}`)
      }
    }

    records = loaded.data
    fields = loaded.fields
    nextId = records.reduce((next, record) =>
      Number.isSafeInteger(record.id) ? Math.max(next, record.id + 1) : next, 1)
    fieldTemplates = new Map()
    for (const field of fields) {
      for (const record of records) {
        if (Object.hasOwn(record, field.name)) {
          fieldTemplates.set(field.name, record[field.name])
          break
        }
      }
    }
    render()
  }

  const read = () => {
    records = readGrid()
    return { data: records, fields }
  }

  const markSaved = () => {
    Array.from(grid.tBodies[0].rows).forEach((row, recordIndex) => {
      for (const editor of row.querySelectorAll('[data-field]')) {
        editor.dataset.present = String(Object.hasOwn(records[recordIndex], editor.dataset.field))
        editor.removeAttribute('data-dirty')
      }
    })
  }

  addRecordButton.addEventListener('click', () => {
    if (!syncGrid()) return
    const idField = fields.find(field => field.name === 'id')
    if (idField && !Number.isSafeInteger(nextId)) {
      setStatus('Cannot add a record because the next ID exceeds the safe integer range.', true)
      return
    }

    const record = Object.fromEntries(fields.map(field => {
      if (fieldTemplates.has(field.name)) {
        return [field.name, blankValue(fieldTemplates.get(field.name))]
      }
      if (field.type === 'multilingual') {
        return [field.name, Object.fromEntries(Object.keys(languages).map(code => [code, '']))]
      }
      if (field.type === 'number') return [field.name, null]
      if (field.type === 'boolean') return [field.name, false]
      return [field.name, '']
    }))
    if (idField) record.id = nextId++
    records.push(record)
    onChange()
    render()
    setStatus('Added a record. Save to keep this change.')
  })

  return { clear, load, read, markSaved }
}
