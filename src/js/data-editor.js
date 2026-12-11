import createDataGrid from './data-grid.js'

const initDataEditor = () => {
  const fileName = document.querySelector('#data-file-name')
  const fileInput = document.querySelector('#data-file-input')
  const selectButton = document.querySelector('#select-data-file')
  const loadButton = document.querySelector('#load-data-file')
  const saveButton = document.querySelector('#save-data-file')
  const addRecordButton = document.querySelector('#add-record')
  const status = document.querySelector('#data-editor-status')
  const gridWrap = document.querySelector('#data-editor-grid-wrap')
  const grid = document.querySelector('#data-editor-grid')

  if (!fileName || !fileInput || !selectButton || !loadButton || !saveButton ||
    !addRecordButton || !status || !gridWrap || !grid) return

  let selectedFile
  let selectedFileHandle
  let isDirty = false

  const setStatus = (message, isError = false) => {
    status.textContent = message
    status.dataset.error = String(isError)
  }

  const dataGrid = createDataGrid({
    grid,
    gridWrap,
    addRecordButton,
    setStatus,
    onChange: () => { isDirty = true }
  })

  const errorMessage = error => error instanceof Error ? error.message : String(error)

  const clearEditor = () => {
    isDirty = false
    dataGrid.clear()
    saveButton.disabled = true
  }

  const chooseFile = (file, handle = null) => {
    selectedFile = file
    selectedFileHandle = handle
    fileName.value = file.name
    fileInput.value = ''
    loadButton.disabled = false
    clearEditor()
    setStatus(`Selected ${file.name}. Choose Load to display its records.`)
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

  loadButton.addEventListener('click', async () => {
    if (!selectedFile) return
    if (isDirty && !window.confirm('Discard unsaved changes and reload this file?')) return

    try {
      const loaded = JSON.parse(await selectedFile.text())
      dataGrid.load(loaded)
      isDirty = false
      saveButton.disabled = false
      setStatus(`Loaded ${loaded.data.length} record${loaded.data.length === 1 ? '' : 's'} from ${selectedFile.name}.`)
    } catch (error) {
      clearEditor()
      setStatus(errorMessage(error), true)
    }
  })

  saveButton.addEventListener('click', async () => {
    try {
      const { data, fields } = dataGrid.read()
      const contents = `${JSON.stringify({ data, fields }, null, 2)}\n`

      if (selectedFileHandle) {
        const writable = await selectedFileHandle.createWritable()
        try {
          await writable.write(contents)
          await writable.close()
        } catch (error) {
          await writable.abort()
          throw error
        }
        dataGrid.markSaved()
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
      dataGrid.markSaved()
      isDirty = false
      setStatus(`Downloaded ${selectedFile.name}. Replace the original file if needed.`)
    } catch (error) {
      setStatus(errorMessage(error), true)
    }
  })
}

initDataEditor()
