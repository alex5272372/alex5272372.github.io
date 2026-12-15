import '../scss/styles.scss'
import '../scss/print-resume.scss'
import '../scss/full-resume.scss'
import './data-editor.js'

if (document.body.classList.contains('dataset-editor-page')) {
  import('./dataset-editor.js')
}

const initTypedText = () => {
  const output = document.querySelector('.typed-text-output')
  const source = document.querySelector('.typed-text')

  if (!output || !source) return

  const strings = source.textContent.split(',').map(text => text.trim()).filter(Boolean)
  if (!strings.length) return

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    output.textContent = strings[0]
    return
  }

  let stringIndex = 0
  let characterIndex = 0
  let deleting = false

  const type = () => {
    const currentString = strings[stringIndex]
    output.textContent = currentString.slice(0, characterIndex)

    let delay = deleting ? 20 : 100
    if (!deleting && characterIndex === currentString.length) {
      deleting = true
      delay = 1000
    } else if (deleting && characterIndex === 0) {
      deleting = false
      stringIndex = (stringIndex + 1) % strings.length
      delay = 500
    }

    characterIndex += deleting ? -1 : 1
    window.setTimeout(type, delay)
  }

  type()
}

const initResumeDatasetPicker = () => {
  const select = document.querySelector('#resume-dataset-select')
  const link = document.querySelector('#resume-dataset-link')
  if (!select || !link) return

  const updateLink = () => {
    if (select.value) link.href = select.value
  }
  select.addEventListener('change', updateLink)
  updateLink()
}

const main = () => {
  const scrollToBottom = document.querySelector('.scroll-to-bottom')
  const backToTop = document.querySelector('.back-to-top')
  const progressBars = document.querySelectorAll('.progress .progress-bar')

  const updateScrollState = () => {
    const isScrolled = window.scrollY > 100

    if (scrollToBottom) scrollToBottom.style.display = isScrolled ? 'none' : ''
    if (backToTop) backToTop.style.display = isScrolled ? 'block' : 'none'

    if (window.scrollY > 2000) {
      progressBars.forEach(progressBar => {
        progressBar.style.width = `${progressBar.getAttribute('aria-valuenow')}%`
      })
    }
  }

  window.addEventListener('scroll', updateScrollState, { passive: true })
  updateScrollState()

  backToTop?.addEventListener('click', event => {
    event.preventDefault()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  })

  initResumeDatasetPicker()
  initTypedText()
}

main()
