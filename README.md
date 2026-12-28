# Portfolio and resume

A static, multilingual portfolio and resume site built with EJS, Sass, Bootstrap, and Webpack. Content is stored in shared JSON records; independent datasets select what appears on each generated page.

## Get started

Use Node.js 22 and npm. CI uses Node.js 22.

```sh
npm ci
npm start
```

Open [http://localhost:8080](http://localhost:8080). The landing page has four working tiles:

- **Portfolio** opens the portfolio page.
- **Resume** lets you select a dataset and open its generated page. The default is the print resume.
- **Data editor** opens the editor for shared data records.
- **Dataset editor** opens the editor for page selections.

Build and test the site with:

```sh
npm run build
npm test
```

The production build writes static HTML and assets to `dist/`. Deploy that directory to a static host. The [GitHub Actions workflow](.github/workflows/webpack.yml) builds on pushes and pull requests and deploys pushes to `main` to GitHub Pages.

## Pages and languages

Every JSON file in [`src/dataset/`](src/dataset/) generates a page for each supported language using its `template`:

| Template | Purpose |
| --- | --- |
| `portfolio` | Portfolio with experience, skills, projects, and other selected content |
| `print-resume` | Print-friendly resume; use the page's print button to save a PDF |
| `full-resume` | Detailed resume |

The filename without `.json` becomes the page name. For example, `print-resume.json` generates `print-resume.html` in English and `print-resume-ua.html` in Ukrainian. Russian and Bulgarian pages use `-ru` and `-bg`; English has no suffix. Landing pages follow the same convention, starting with `index.html`. The editors are available at `data-editor.html` and `dataset-editor.html`.

The language selector links to the same page in English, Russian, Ukrainian, and Bulgarian. Translatable records use `en`, `ru`, `ua`, and `bg` keys; Ukrainian uses `uk` as the HTML language tag. UI text is in [`src/translations.js`](src/translations.js), and language metadata and proficiency levels are in [`src/js/common.js`](src/js/common.js). The editor interfaces are in English.

## Edit content

Shared records live in [`src/data/`](src/data/). Each JSON file contains a `data` array and a `fields` array describing the data editor's columns. Supported field types are `text`, `date`, `number`, `boolean`, `enum`, `reference`, and `multilingual`. Records use IDs and do not have a `state` field.

To edit records:

1. Open **Data editor** and select a JSON file from `src/data/`.
2. Edit, add, or remove records as needed. Reference fields select records from the configured source.
3. Save the file. With browser file-system access, the editor writes to the selected file; otherwise it downloads JSON for you to replace the original.

The editor validates the file and reports errors. Its reference choices come from the site's data at build time; rebuild or restart the development server and reload the editor after changing shared reference data.

## Datasets

Datasets in [`src/dataset/`](src/dataset/) select and order records without changing the source data. The main datasets are `portfolio.json`, `print-resume.json`, and `full-resume.json`; other files can target particular jobs. Each dataset has a display `name`, a `template`, a `summaryId`, and sections for the supported collections. Most sections are arrays of record IDs; unused sections can be empty arrays. Keep all required sections when copying or creating a dataset.

Experience entries select responsibilities and their dataset-specific technologies. For example:

```json
{
  "experienceId": 23,
  "responsibility": [
    { "responsibilityId": 83, "technologyId": [62, 63] }
  ]
}
```

A responsibility entry can also specify an `outcomeId`. Language entries use objects such as `{ "code": "en", "level": "B2" }`. Selection order determines display order. References and duplicate selections are validated; invalid IDs cause an error.

Open **Dataset editor** to load an existing dataset, choose its name and template, and select or reorder records, responsibilities, outcomes, technologies, and languages. Save it using the same direct-write or download behavior as the data editor. To make a new dataset, copy an existing dataset to a new `.json` file in `src/dataset/` and edit the copy. A build generates its localized pages automatically.

### Shared references and skills

- Experiences and recommendations refer to positions; experiences, education, certifications, and optionally training refer to organizations.
- Education, certifications, and training refer to qualifications. Responsibilities refer to technologies; datasets select responsibilities, technologies, and optional outcomes for each experience.
- A skill's optional `groupId` refers to another skill. The group heading uses that skill's localized name.
- The portfolio converts a skill's optional `years` to a percentage on a five-year scale: four years is 80%, and five or more years is 100%. A skill without `years` has no progress bar.

## Tailor a resume

Store job descriptions or notes in [`examples/jobs/`](examples/jobs/). Create a separate dataset for an application, selecting and ordering relevant, supported records while leaving existing datasets unchanged. Add source records only for facts supported by the candidate's evidence. Run `npm run build`, open the generated page from the landing-page selector, and review it before printing.

The [resume-building workflow](.github/skills/resume-building/SKILL.md) describes how to add evidence and tailor a dataset.

## Project layout

| Path | Purpose |
| --- | --- |
| `src/data/` | Shared content and reference records |
| `src/dataset/` | Page-specific selections and template choices |
| `src/templateData.js` | Dataset loading, reference resolution, and localization |
| `src/index.ejs` | Landing page |
| `src/templates/` | Page templates and shared partials |
| `src/js/`, `src/scss/`, `src/img/` | Browser code, styles, and images |
| `examples/` | Job postings and sample resume data |
| `test/` | Node.js tests |

The portfolio and resume tiles use static thumbnails in `src/img/landing-portfolio.jpg` and `src/img/landing-resume.jpg`; update them when their previews become outdated.
