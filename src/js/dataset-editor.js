import { datasetSectionDefinitions, validateDataset } from './dataset-editor-model.js'

const createButton = (text, action, className = 'dataset-editor-action') => {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = className
  button.dataset.action = action
  button.textContent = text
  return button
}

const createSelect = (options, value, label) => {
  const select = document.createElement('select')
  select.className = 'dataset-editor-select'
  select.setAttribute('aria-label', label)

  const placeholder = document.createElement('option')
  placeholder.value = ''
  placeholder.textContent = 'Select...'
  select.append(placeholder)

  for (const optionValue of options) {
    const option = document.createElement('option')
    option.value = String(optionValue.value)
    option.textContent = optionValue.label
    select.append(option)
  }
  select.value = value === undefined || value === null ? '' : String(value)
  return select
}

const createActionGroup = row => {
  const actions = document.createElement('div')
  actions.className = 'dataset-editor-actions'
  const moveUp = createButton('Up', 'move-up')
  moveUp.setAttribute('aria-label', 'Move item up')
  const moveDown = createButton('Down', 'move-down')
  moveDown.setAttribute('aria-label', 'Move item down')
  const remove = createButton('Remove', 'remove-item')
  remove.setAttribute('aria-label', 'Remove item')
  actions.append(moveUp, moveDown, remove)
  row.append(actions)
}

const makeRow = (kind, className = 'dataset-editor-item-row') => {
  const row = document.createElement('div')
  row.className = className
  row.dataset.rowType = kind
  return row
}

const createIdRow = (options, value, label) => {
  const row = makeRow('id')
  row.append(createSelect(options, value, label))
  createActionGroup(row)
  return row
}

const createReferenceList = (key, title, options, selectedValues) => {
  const wrapper = document.createElement('section')
  wrapper.className = 'dataset-editor-reference-list'
  wrapper.dataset.referenceList = key

  const heading = document.createElement('h3')
  heading.textContent = title
  wrapper.append(heading)

  const list = document.createElement('div')
  list.className = 'dataset-editor-items'
  list.dataset.list = 'references'
  for (const value of selectedValues ?? []) {
    list.append(createIdRow(options, value, `${title} ID`))
  }
  wrapper.append(list)

  const addButton = createButton(`Add ${title.toLowerCase()}`, 'add-reference')
  addButton.dataset.referenceKey = key
  wrapper.append(addButton)
  return wrapper
}

const createExperienceRow = value => {
  const row = makeRow('experience', 'dataset-editor-experience-item')
  const header = document.createElement('div')
  header.className = 'dataset-editor-experience-heading'
  const select = createSelect(
    datasetSectionDefinitions.experience.options,
    value?.experienceId,
    'Experience'
  )
  select.dataset.role = 'experience-id'
  header.append(select)
  createActionGroup(header)
  row.append(header)

  const references = document.createElement('div')
  references.className = 'dataset-editor-experience-references'
  references.append(
    createReferenceList(
      'responsibilityId',
      'Responsibilities',
      datasetSectionDefinitions.experience.responsibilities,
      value?.responsibilityId
    ),
    createReferenceList(
      'technologyId',
      'Technologies',
      datasetSectionDefinitions.experience.technologies,
      value?.technologyId
    )
  )
  row.append(references)
  return row
}

const createLanguageRow = value => {
  const row = makeRow('language', 'dataset-editor-language-item')
  const code = createSelect(datasetSectionDefinitions.language.codes, value?.code, 'Language')
  code.dataset.role = 'language-code'
  const level = createSelect(datasetSectionDefinitions.language.levels, value?.level, 'Language level')
  level.dataset.role = 'language-level'
  row.append(code, level)
  createActionGroup(row)
  return row
}

const updateOrderButtons = list => {
  const rows = Array.from(list.children).filter(row => row.dataset.rowType)
  rows.forEach((row, index) => {
    const up = row.querySelector('[data-action="move-up"]')
    const down = row.querySelector('[data-action="move-down"]')
    up.disabled = index === 0
    down.disabled = index === rows.length - 1
  })
}

const sectionRows = section => {
  const list = section.querySelector('[data-list]')
  return Array.from(list.children).filter(row => row.dataset.rowType)
}

const numericValue = value => value === '' ? null : Number(value)

const readDataset = container => Object.fromEntries(
  Array.from(container.children, section => {
    const name = section.dataset.section
    const definition = datasetSectionDefinitions[name]
    const rows = sectionRows(section)

    if (definition.kind === 'ids') {
      return [name, rows.map(row => numericValue(row.querySelector('select').value))]
    }

    if (definition.kind === 'experience') {
      return [name, rows.map(row => ({
        experienceId: numericValue(row.querySelector('[data-role="experience-id"]').value),
        responsibilityId: Array.from(
          row.querySelector('[data-reference-list="responsibilityId"] [data-list="references"]').children,
          item => numericValue(item.querySelector('select').value)
        ),
        technologyId: Array.from(
          row.querySelector('[data-reference-list="technologyId"] [data-list="references"]').children,
          item => numericValue(item.querySelector('select').value)
        )
      }))]
    }

    return [name, rows.map(row => ({
      code: row.querySelector('[data-role="language-code"]').value,
      level: row.querySelector('[data-role="language-level"]').value
    }))]
  })
)

const renderDataset = (container, dataset) => {
  container.replaceChildren()

  for (const [name, definition] of Object.entries(datasetSectionDefinitions)) {
    const section = document.createElement('fieldset')
    section.className = 'dataset-editor-section'
    section.dataset.section = name

    const legend = document.createElement('legend')
    legend.textContent = definition.label
    section.append(legend)

    const list = document.createElement('div')
    list.className = 'dataset-editor-items'
    list.dataset.list = definition.kind
    section.append(list)

    if (definition.kind === 'ids') {
      for (const value of dataset[name]) {
        list.append(createIdRow(definition.options, value, `${definition.label} ID`))
      }
      section.append(createButton(`Add ${definition.label.toLowerCase()} item`, 'add-item'))
    } else if (definition.kind === 'experience') {
      for (const value of dataset[name]) list.append(createExperienceRow(value))
      section.append(createButton('Add experience', 'add-item'))
    } else {
      for (const value of dataset[name]) list.append(createLanguageRow(value))
      section.append(createButton('Add language', 'add-item'))
    }

    updateOrderButtons(list)
    section.querySelectorAll('[data-list="references"]').forEach(updateOrderButtons)
    container.append(section)
  }

  container.hidden = false
}

const initDatasetEditor = () => {
  const fileName = document.querySelector('#dataset-file-name')
  const fileInput = document.querySelector('#dataset-file-input')
  const selectButton = document.querySelector('#select-dataset-file')
  const saveButton = document.querySelector('#save-dataset-file')
  const status = document.querySelector('#dataset-editor-status')
  const sections = document.querySelector('#dataset-editor-sections')
  if (!fileName || !fileInput || !selectButton || !saveButton || !status || !sections) return

  let selectedFile
  let selectedFileHandle
  let isDirty = false
  let selectionVersion = 0

  const setStatus = (message, isError = false) => {
    status.textContent = message
    status.dataset.error = String(isError)
  }

  const clearEditor = () => {
    isDirty = false
    sections.replaceChildren()
    sections.hidden = true
    saveButton.disabled = true
  }

  const markDirty = () => {
    isDirty = true
    saveButton.disabled = false
    setStatus('Unsaved changes.')
  }

  sections.addEventListener('change', markDirty)
  sections.addEventListener('click', event => {
    const button = event.target.closest('[data-action]')
    if (!button) return

    const action = button.dataset.action
    if (action === 'add-item') {
      const section = button.closest('[data-section]')
      const list = section.querySelector('[data-list]')
      const definition = datasetSectionDefinitions[section.dataset.section]
      if (definition.kind === 'ids') {
        list.append(createIdRow(definition.options, null, `${definition.label} ID`))
      } else if (definition.kind === 'experience') {
        list.append(createExperienceRow())
      } else {
        list.append(createLanguageRow())
      }
      updateOrderButtons(list)
      markDirty()
      return
    }

    if (action === 'add-reference') {
      const wrapper = button.closest('[data-reference-list]')
      const key = wrapper.dataset.referenceList
      const options = key === 'responsibilityId'
        ? datasetSectionDefinitions.experience.responsibilities
        : datasetSectionDefinitions.experience.technologies
      const list = wrapper.querySelector('[data-list="references"]')
      list.append(createIdRow(options, null, `${wrapper.querySelector('h3').textContent} ID`))
      updateOrderButtons(list)
      markDirty()
      return
    }

    const row = button.closest('[data-row-type]')
    if (!row) return
    const list = row.parentElement
    if (action === 'remove-item') {
      row.remove()
    } else if (action === 'move-up' && row.previousElementSibling) {
      list.insertBefore(row, row.previousElementSibling)
    } else if (action === 'move-down' && row.nextElementSibling) {
      list.insertBefore(row.nextElementSibling, row)
    } else {
      return
    }
    updateOrderButtons(list)
    markDirty()
  })

  const errorMessage = error => error instanceof Error ? error.message : String(error)
  const loadFile = async (file, version) => {
    try {
      const dataset = JSON.parse(await file.text())
      if (version !== selectionVersion) return
      validateDataset(dataset)
      renderDataset(sections, dataset)
      isDirty = false
      saveButton.disabled = false
      setStatus(`Loaded ${file.name}.`)
    } catch (error) {
      if (version !== selectionVersion) return
      clearEditor()
      setStatus(errorMessage(error), true)
    }
  }

  const chooseFile = (file, handle = null) => {
    const version = ++selectionVersion
    selectedFile = file
    selectedFileHandle = handle
    fileName.value = file.name
    fileInput.value = ''
    clearEditor()
    setStatus(`Loading ${file.name}...`)
    loadFile(file, version)
  }

  const discardUnsavedChanges = () =>
    !isDirty || window.confirm('Discard unsaved changes and select another file?')

  selectButton.addEventListener('click', async () => {
    if (!discardUnsavedChanges()) return

    if (typeof window.showOpenFilePicker === 'function') {
      try {
        const [handle] = await window.showOpenFilePicker({
          multiple: false,
          types: [{ description: 'JSON files', accept: { 'application/json': ['.json'] }}]
        })
        chooseFile(await handle.getFile(), handle)
      } catch (error) {
        if (error?.name !== 'AbortError') setStatus(errorMessage(error), true)
      }
      return
    }

    fileInput.click()
  })

  fileInput.addEventListener('change', () => {
    const [file] = fileInput.files
    if (file) chooseFile(file)
  })

  saveButton.addEventListener('click', async () => {
    try {
      const dataset = readDataset(sections)
      validateDataset(dataset)
      const contents = `${JSON.stringify(dataset, null, 2)}\n`

      if (selectedFileHandle) {
        const writable = await selectedFileHandle.createWritable()
        try {
          await writable.write(contents)
          await writable.close()
        } catch (error) {
          await writable.abort()
          throw error
        }
        isDirty = false
        setStatus(`Saved changes to ${selectedFile.name}.`)
        return
      }

      const url = window.URL.createObjectURL(new window.Blob([contents], { type: 'application/json' }))
      const download = document.createElement('a')
      download.href = url
      download.download = selectedFile.name
      download.click()
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
      isDirty = false
      setStatus(`Downloaded ${selectedFile.name}. Replace the original file if needed.`)
    } catch (error) {
      setStatus(errorMessage(error), true)
    }
  })
}

initDatasetEditor()
