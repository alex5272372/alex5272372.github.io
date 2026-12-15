export const updateDataListOrderButtons = list => {
  const rows = Array.from(list.children).filter(row => row.dataset.rowType)
  rows.forEach((row, index) => {
    const up = row.querySelector('[data-action="move-up"]')
    const down = row.querySelector('[data-action="move-down"]')
    up.disabled = index === 0
    down.disabled = index === rows.length - 1
  })
}

export const attachDataListActions = (root, createRow, onChange) => {
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-action]')
    if (!button || !root.contains(button)) return

    const action = button.dataset.action
    if (action === 'add-item' || action === 'add-reference') {
      const list = button.parentElement.querySelector('[data-list]')
      if (!list) throw new Error('The data-list add button has no list.')
      const row = createRow(button, list)
      if (!row) throw new Error('The data-list row could not be created.')
      list.append(row)
      updateDataListOrderButtons(list)
      onChange(row)
      return
    }

    const row = button.closest('[data-row-type]')
    if (!row) return
    const list = row.parentElement
    let changedElement

    if (action === 'remove-item') {
      row.remove()
      changedElement = list
    } else if (action === 'move-up' && row.previousElementSibling) {
      list.insertBefore(row, row.previousElementSibling)
      changedElement = row
    } else if (action === 'move-down' && row.nextElementSibling) {
      list.insertBefore(row.nextElementSibling, row)
      changedElement = row
    } else {
      return
    }

    updateDataListOrderButtons(list)
    onChange(changedElement)
  })
}
