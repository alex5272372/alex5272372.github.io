import {
  datasetSectionDefinitions, datasetTemplateOptions, validateDataset
} from './dataset-editor-model.js'
import { attachDataListActions, updateDataListOrderButtons } from './data-list.js'

const cloneTemplate = id => {
  const template = document.querySelector(`#${id}`)
  if (!template) throw new Error(`The ${id} template is missing.`)
  return template.content.firstElementChild.cloneNode(true)
}

const fillSelect = (select, options, value, label) => {
  select.setAttribute('aria-label', label)

  const placeholder = document.createElement('option')
  placeholder.value = ''
  placeholder.textContent = 'Select...'
  select.replaceChildren(placeholder)

  for (const optionValue of options) {
    const option = document.createElement('option')
    option.value = String(optionValue.value)
    option.textContent = optionValue.label
    select.append(option)
  }
  select.value = value === undefined || value === null ? '' : String(value)
}

const createSelect = (options, value, label) => {
  const select = document.createElement('select')
  select.className = 'dataset-editor-select'
  fillSelect(select, options, value, label)
  return select
}

const createActionGroup = row => {
  const template = document.querySelector('#data-list-row-template')
  const actions = template?.content.querySelector('.dataset-editor-actions')
  if (!actions) throw new Error('The data-list-row template has no actions.')
  row.append(actions.cloneNode(true))
}

const makeRow = (kind, className = 'dataset-editor-item-row') => {
  const row = document.createElement('div')
  row.className = className
  row.dataset.rowType = kind
  return row
}

const createIdRow = (options, value, label) => {
  const row = cloneTemplate('data-list-row-template')
  fillSelect(row.querySelector('select'), options, value, label)
  return row
}

const createReferenceList = (key, title, options, selectedValues) => {
  const wrapper = document.createElement('section')
  wrapper.className = 'dataset-editor-reference-list'
  wrapper.dataset.referenceList = key

  const heading = document.createElement('h3')
  heading.textContent = title
  wrapper.append(heading)

  const listWrapper = cloneTemplate('data-list-template')
  const list = listWrapper.querySelector('[data-list]')
  list.dataset.list = 'references'
  for (const value of selectedValues ?? []) {
    list.append(createIdRow(options, value, `${title} ID`))
  }
  const addButton = listWrapper.querySelector('[data-list-add]')
  addButton.dataset.action = 'add-reference'
  addButton.dataset.referenceKey = key
  addButton.setAttribute('aria-label', `Add ${title.toLowerCase()}`)
  wrapper.append(listWrapper)
  return wrapper
}

const createResponsibilityRow = value => {
  const row = makeRow('responsibility', 'dataset-editor-responsibility-item')
  const header = document.createElement('div')
  header.className = 'dataset-editor-experience-heading'
  const select = createSelect(
    datasetSectionDefinitions.experience.responsibilities, value?.responsibilityId, 'Responsibility'
  )
  select.dataset.role = 'responsibility-id'
  header.append(select)
  createActionGroup(header)

  const outcomeDefinition = datasetSectionDefinitions.experience.outcome
  const outcome = createSelect(
    outcomeDefinition.options,
    value?.outcomeId,
    `${outcomeDefinition.label}${outcomeDefinition.optional ? ' (optional)' : ''}`
  )
  outcome.dataset.role = 'outcome-id'
  outcome.firstElementChild.textContent = 'No outcome'

  row.append(
    header,
    outcome,
    createReferenceList(
      'technologyId', 'Technologies', datasetSectionDefinitions.experience.technologies, value?.technologyId
    )
  )
  return row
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

  const wrapper = document.createElement('section')
  wrapper.className = 'dataset-editor-reference-list'
  wrapper.dataset.referenceList = 'responsibility'
  const heading = document.createElement('h3')
  heading.textContent = 'Responsibilities'
  const listWrapper = cloneTemplate('data-list-template')
  const list = listWrapper.querySelector('[data-list]')
  list.dataset.list = 'responsibilities'
  const addButton = listWrapper.querySelector('[data-list-add]')
  for (const responsibility of value?.responsibility ?? []) {
    list.append(createResponsibilityRow(responsibility))
  }
  addButton.dataset.action = 'add-reference'
  addButton.setAttribute('aria-label', 'Add responsibility')
  wrapper.append(heading, listWrapper)
  row.append(wrapper)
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

const createDatasetListRow = button => {
  if (button.dataset.action === 'add-item') {
    const section = button.closest('[data-section]')
    const definition = datasetSectionDefinitions[section.dataset.section]
    if (definition.kind === 'ids') {
      return createIdRow(definition.options, null, `${definition.label} ID`)
    }
    if (definition.kind === 'experience') return createExperienceRow()
    return createLanguageRow()
  }

  const wrapper = button.closest('[data-reference-list]')
  const key = wrapper.dataset.referenceList
  if (key === 'responsibility') return createResponsibilityRow()
  return createIdRow(datasetSectionDefinitions.experience.technologies, null, 'Technology ID')
}

const sectionRows = section => {
  const list = section.querySelector('[data-list]')
  return Array.from(list.children).filter(row => row.dataset.rowType)
}

const numericValue = value => value === '' ? null : Number(value)

const readDataset = (container, datasetNameInput, templateSelect) => ({
  name: datasetNameInput.value,
  template: templateSelect.value,
  ...Object.fromEntries(Array.from(container.children, section => {
    const name = section.dataset.section
    const definition = datasetSectionDefinitions[name]
    if (definition.kind === 'id') {
      return [name, numericValue(section.querySelector('[data-role="single-id"]').value)]
    }
    const rows = sectionRows(section)

    if (definition.kind === 'ids') {
      return [name, rows.map(row => numericValue(row.querySelector('select').value))]
    }

    if (definition.kind === 'experience') {
      return [name, rows.map(row => ({
        experienceId: numericValue(row.querySelector('[data-role="experience-id"]').value),
        responsibility: Array.from(
          row.querySelector('[data-list="responsibilities"]').children,
          item => {
            const outcomeId = numericValue(item.querySelector('[data-role="outcome-id"]').value)
            return {
              responsibilityId: numericValue(item.querySelector('[data-role="responsibility-id"]').value),
              ...(outcomeId === null ? {} : { outcomeId }),
              technologyId: Array.from(
                item.querySelector('[data-list="references"]').children,
                technology => numericValue(technology.querySelector('select').value)
              )
            }
          }
        )
      }))]
    }

    return [name, rows.map(row => ({
      code: row.querySelector('[data-role="language-code"]').value,
      level: row.querySelector('[data-role="language-level"]').value
    }))]
  }))
})

const renderDataset = (container, dataset) => {
  container.replaceChildren()

  for (const [name, definition] of Object.entries(datasetSectionDefinitions)) {
    const section = cloneTemplate('data-section-template')
    section.dataset.section = name
    section.querySelector('[data-section-label]').textContent = definition.label
    if (definition.kind === 'id') {
      const select = createSelect(definition.options, dataset[name], `${definition.label} ID`)
      select.dataset.role = 'single-id'
      section.querySelector('[data-section-list]').append(select)
      container.append(section)
      continue
    }
    const listWrapper = cloneTemplate('data-list-template')
    const list = listWrapper.querySelector('[data-list]')
    list.dataset.list = definition.kind
    const addButton = listWrapper.querySelector('[data-list-add]')
    addButton.dataset.action = 'add-item'

    if (definition.kind === 'ids') {
      for (const value of dataset[name]) {
        list.append(createIdRow(definition.options, value, `${definition.label} ID`))
      }
      addButton.setAttribute('aria-label', `Add ${definition.label.toLowerCase()} item`)
    } else if (definition.kind === 'experience') {
      for (const value of dataset[name]) list.append(createExperienceRow(value))
      addButton.setAttribute('aria-label', 'Add experience')
    } else {
      for (const value of dataset[name]) list.append(createLanguageRow(value))
      addButton.setAttribute('aria-label', 'Add language')
    }

    section.querySelector('[data-section-list]').append(listWrapper)
    updateDataListOrderButtons(list)
    section.querySelectorAll('[data-list="references"], [data-list="responsibilities"]')
      .forEach(updateDataListOrderButtons)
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
  const datasetName = document.querySelector('#dataset-name')
  const datasetTemplate = document.querySelector('#dataset-template')
  const datasetMetadataFields = document.querySelectorAll('.dataset-editor-metadata-field')
  if (!fileName || !fileInput || !selectButton || !saveButton || !status || !sections ||
    !datasetName || !datasetTemplate || !datasetMetadataFields.length) return
  fillSelect(datasetTemplate, datasetTemplateOptions, null, 'Dataset template')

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
    datasetName.value = ''
    datasetName.removeAttribute('data-dirty')
    datasetTemplate.value = ''
    datasetTemplate.removeAttribute('data-dirty')
    datasetMetadataFields.forEach(field => { field.hidden = true })
    saveButton.disabled = true
  }

  const markDirty = target => {
    if (target) target.dataset.dirty = 'true'
    isDirty = true
    saveButton.disabled = false
    setStatus('Unsaved changes.')
  }

  const markSaved = () => {
    sections.querySelectorAll('[data-dirty]').forEach(element => {
      element.removeAttribute('data-dirty')
    })
    datasetName.removeAttribute('data-dirty')
    datasetTemplate.removeAttribute('data-dirty')
    isDirty = false
  }

  attachDataListActions(sections, createDatasetListRow, markDirty)
  sections.addEventListener('change', event => markDirty(event.target))
  datasetName.addEventListener('input', () => markDirty(datasetName))
  datasetTemplate.addEventListener('change', () => markDirty(datasetTemplate))

  const errorMessage = error => error instanceof Error ? error.message : String(error)
  const loadFile = async (file, version) => {
    try {
      const dataset = JSON.parse(await file.text())
      if (version !== selectionVersion) return
      validateDataset(dataset)
      renderDataset(sections, dataset)
      datasetName.value = dataset.name ?? file.name.replace(/\.json$/i, '')
      const fileTemplate = file.name.replace(/\.json$/i, '')
      datasetTemplate.value = dataset.template ??
        datasetTemplateOptions.find(option => option.value === fileTemplate)?.value ?? ''
      datasetMetadataFields.forEach(field => { field.hidden = false })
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
      const dataset = readDataset(sections, datasetName, datasetTemplate)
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
        markSaved()
        setStatus(`Saved changes to ${selectedFile.name}.`)
        return
      }

      const url = window.URL.createObjectURL(new window.Blob([contents], { type: 'application/json' }))
      const download = document.createElement('a')
      download.href = url
      download.download = selectedFile.name
      download.click()
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
      markSaved()
      setStatus(`Downloaded ${selectedFile.name}. Replace the original file if needed.`)
    } catch (error) {
      setStatus(errorMessage(error), true)
    }
  })
}

initDatasetEditor()
