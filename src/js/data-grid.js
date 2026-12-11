const supportedFieldTypes = new Set(['text', 'date', 'number', 'boolean', 'json'])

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

  const clear = () => {
    records = []
    fields = []
    fieldTemplates = new Map()
    grid.tHead.replaceChildren()
    grid.tBodies[0].replaceChildren()
    gridWrap.hidden = true
    addRecordButton.disabled = true
  }

  const editorFor = (value, present, recordIndex, field) => {
    const type = field.type
    const editor = document.createElement(type === 'json' ? 'textarea' : type === 'boolean' ? 'select' : 'input')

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
    }

    editor.className = 'data-editor-cell'
    editor.dataset.field = field.name
    editor.dataset.type = type
    editor.dataset.present = String(present)
    editor.setAttribute('aria-label', `Record ${recordIndex + 1}, ${field.label}`)
    editor.value = present
      ? type === 'json' ? JSON.stringify(value, null, 2) : String(value)
      : type === 'boolean' ? 'false' : ''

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

      if (editor.dataset.type === 'text' || editor.dataset.type === 'date') {
        entries.push([field, value])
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

      try {
        entries.push([field, JSON.parse(value)])
      } catch (error) {
        throw new Error(`Record ${recordIndex + 1}, ${field}: ${errorMessage(error)}`, { cause: error })
      }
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
    const recordHeader = document.createElement('th')
    recordHeader.scope = 'col'
    recordHeader.textContent = 'Record'
    headerRow.append(recordHeader)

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
      const rowHeader = document.createElement('th')
      rowHeader.scope = 'row'
      rowHeader.textContent = String(recordIndex + 1)
      row.append(rowHeader)

      for (const field of fields) {
        const cell = document.createElement('td')
        cell.append(editorFor(record[field.name], Object.hasOwn(record, field.name), recordIndex, field))
        row.append(cell)
      }

      const actionCell = document.createElement('td')
      const removeRecordButton = document.createElement('button')
      removeRecordButton.type = 'button'
      removeRecordButton.className = 'data-editor-remove-record'
      removeRecordButton.textContent = 'Remove'
      removeRecordButton.setAttribute('aria-label', `Remove record ${recordIndex + 1}`)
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
        !supportedFieldTypes.has(field.type)) {
        throw new Error('Each field must have a name, label, and supported type.')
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

  addRecordButton.addEventListener('click', () => {
    if (!syncGrid()) return
    records.push(Object.fromEntries(fields.map(field => {
      if (fieldTemplates.has(field.name)) {
        return [field.name, blankValue(fieldTemplates.get(field.name))]
      }
      if (field.type === 'number' || field.type === 'json') return [field.name, null]
      if (field.type === 'boolean') return [field.name, false]
      return [field.name, '']
    })))
    onChange()
    render()
    setStatus('Added a record. Save to keep this change.')
  })

  return { clear, load, read }
}
