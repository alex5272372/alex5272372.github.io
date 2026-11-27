# Portfolio

A personal portfolio and resume website built with EJS templates, Sass, and Webpack. The site includes a printable resume at `print-resume.html`.

## Requirements

- Node.js and npm

## Getting started

Install the project dependencies:

```sh
npm install
```

Start the development server at [http://localhost:8080](http://localhost:8080):

```sh
npm start
```

Create a production build:

```sh
npm run build
```

Webpack writes the static site to `dist/`, including the portfolio, printable resumes, and bundled assets. Deploy the contents of `dist/` to a static web host.

The English pages use `index.html` and `print-resume.html`. Russian, Ukrainian, and Bulgarian pages use the `-ru`, `-ua`, and `-bg` suffixes (for example, `index-ua.html`). The language selector links to the corresponding page in each language.

## Updating portfolio content

Portfolio content is stored in JSON files in `src/data/`. Each record has a `state` field:

- `main` records are included in the rendered site.
- `draft` records are retained in the data but hidden.

To change which records are rendered, edit the relevant JSON file and set the record's state. The shared `appState` in `src/templateData.js` is set to `main`; keep it that way to render the published records.

Translatable data fields use objects with `en`, `ru`, `ua`, and `bg` keys. Language-independent values such as dates, URLs, and technology names remain shared. Interface labels are translated in `src/translations.js`. Ukrainian uses `ua` as the data key and `uk` as the HTML language tag.

Available content files:

| File | Content |
| --- | --- |
| `certifications.json` | Certifications |
| `personalInfo.json` | Personal and contact details |
| `education.json` | Education |
| `experience.json` | Work experience |
| `interests.json` | Interests |
| `languages.json` | Languages |
| `positions.json` | Animated position titles |
| `projects.json` | Portfolio projects |
| `recommendations.json` | Recommendations |
| `skills.json` | Skills |
| `summary.json` | Profile summary |
| `training.json` | Training |

The EJS page templates are in `src/`, with reusable section templates in `src/templates/`. Styles are in `src/scss/`, and images and other visual assets are in `src/img/`.

After updating content or styles, run `npm run build` to generate the updated site.

Run the tests with `npm test`.
