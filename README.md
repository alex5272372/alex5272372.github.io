# Portfolio

A personal portfolio and resume website built with EJS templates, Sass, and Webpack. A tile-based landing page links to the portfolio and printable resume.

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

Use the JSON data editor at `http://localhost:8080/data-editor.html` to load and edit a data file. Saving writes directly to the selected file when the browser supports file access; otherwise, it downloads the edited JSON.

Create a production build:

```sh
npm run build
```

Webpack writes the static site to `dist/`, including the landing page, portfolio, printable resumes, and bundled assets. Deploy the contents of `dist/` to a static web host.

The English pages use `index.html`, `portfolio.html`, and `print-resume.html`. Russian, Ukrainian, and Bulgarian pages use the `-ru`, `-ua`, and `-bg` suffixes (for example, `portfolio-ua.html`). The language selector links to the corresponding page in each language. The landing page includes two placeholder tiles for future pages.

The portfolio and resume tiles use static English-page thumbnails in `src/img/landing-portfolio.jpg` and `src/img/landing-resume.jpg`. Refresh them when the page previews change; the resume thumbnail omits contact details.

## Updating portfolio content

Content is stored in JSON files in `src/data/`. Each file is an object containing a `data` array of records and a `fields` array of grid descriptors (`name`, `label`, and `type`). Supported grid types are `text`, `date`, `number`, `boolean`, and `json`. The files `src/dataset/portfolio.json` and `src/dataset/print-resume.json` select records independently for the portfolio and printable resume. Most dataset sections contain an array of record IDs; experience and language sections contain objects with their identifier and dataset-specific fields. The array order determines display order. Language names come from `src/translations.js`, and their levels are selected with `langLevel`.

To show or hide a record, add or remove its identifier in the relevant dataset. Records not selected by a dataset remain in the data files. Each identifier must be unique within its data file and dataset section; missing or duplicate references fail the build.

Translatable data fields use objects with `en`, `ru`, `ua`, and `bg` keys. Language-independent values such as dates, URLs, and technology names remain shared. Interface labels are translated in `src/translations.js`. Ukrainian uses `ua` as the data key and `uk` as the HTML language tag.

Education, experience, certification, and training records reference an organization by `organizationId` in `organization.json`; the organization name is displayed in the selected language. Training may omit the organization if unknown. Experience entries link to the organization's URL when provided. Organization records are shared reference data, not a dataset section. Invalid organization references or duplicate organization IDs fail the build. Education, certifications, and training reference their names by `qualificationId` in `qualification.json`; certifications can also include an optional `certificateNumber`. Qualification references are resolved independently of the qualifications selected for the animated text; invalid references or duplicate qualification IDs fail the build.

Experience and recommendation records reference positions by `positionId` in `position.json`. Position records are shared reference data, not a dataset section; invalid references or duplicate position IDs fail the build.

Experience records reference ordered responsibilities. Shared responsibility records contain their associated `technologyId` arrays, editable in the data editor. Each dataset experience selects an ordered `responsibility` array: each entry has a `responsibilityId`, an optional `outcomeId`, and a dataset-specific `technologyId` array. The dataset editor lets you edit these nested selections independently of the shared responsibility technologies. Responsibilities, outcomes, and technologies are shared reference data, not dataset sections; invalid references or duplicate IDs fail the build. Selected technologies appear after the responsibility name, followed by any outcome.

Available content files:

| File | Content |
| --- | --- |
| `certification.json` | Certifications |
| `personalInfo.json` | Personal and contact details |
| `education.json` | Education |
| `experience.json` | Work experience |
| `interest.json` | Interests |
| `outcome.json` | Shared responsibility outcomes |
| `organization.json` | Education and training organizations, employers, and certification issuers |
| `position.json` | Shared work positions |
| `qualification.json` | Shared qualification names and animated text |
| `project.json` | Portfolio projects |
| `recommendation.json` | Recommendations |
| `responsibility.json` | Shared work responsibilities |
| `skill.json` | Skills |
| `summary.json` | Profile summary |
| `technology.json` | Shared work technologies |
| `training.json` | Training |

The landing page template is `src/index.ejs`; the portfolio and resume templates are in `src/templates/`, with shared partials in `src/partials/`. Styles are in `src/scss/`, and images and other visual assets are in `src/img/`.

After updating content or styles, run `npm run build` to generate the updated site.

Run the tests with `npm test`.
