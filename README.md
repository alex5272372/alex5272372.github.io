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

Create a production build:

```sh
npm run build
```

Webpack writes the static site to `dist/`, including the landing page, portfolio, printable resumes, and bundled assets. Deploy the contents of `dist/` to a static web host.

The English pages use `index.html`, `portfolio.html`, and `print-resume.html`. Russian, Ukrainian, and Bulgarian pages use the `-ru`, `-ua`, and `-bg` suffixes (for example, `portfolio-ua.html`). The language selector links to the corresponding page in each language. The landing page includes two placeholder tiles for future pages.

## Updating portfolio content

Content is stored in JSON files in `src/data/`. The files `src/datasets/portfolio.json` and `src/datasets/print-resume.json` select records independently for the portfolio and printable resume. Each dataset section contains an array of IDs corresponding to records in the matching data file; the array order determines display order. Language records use their `code` as the identifier.

To show or hide a record, add or remove its identifier in the relevant dataset. Records not selected by a dataset remain in the data files. Each identifier must be unique within its data file and dataset section; missing or duplicate references fail the build.

Translatable data fields use objects with `en`, `ru`, `ua`, and `bg` keys. Language-independent values such as dates, URLs, and technology names remain shared. Interface labels are translated in `src/translations.js`. Ukrainian uses `ua` as the data key and `uk` as the HTML language tag.

Education, experience, certification, and training records reference an organization by its `organization` ID in `organizations.json`; the organization name is displayed in the selected language. Training may omit the organization if unknown. Experience entries link to the organization's URL when provided. Organization records are shared reference data, not a dataset section. Invalid organization references or duplicate organization IDs fail the build. Certifications can also include an optional `certificateNumber`, which is displayed with the `name`.

Available content files:

| File | Content |
| --- | --- |
| `certifications.json` | Certifications |
| `personalInfo.json` | Personal and contact details |
| `education.json` | Education |
| `experience.json` | Work experience |
| `interests.json` | Interests |
| `languages.json` | Languages |
| `organizations.json` | Education and training organizations, employers, and certification issuers |
| `specializations.json` | Animated specialization titles |
| `projects.json` | Portfolio projects |
| `recommendations.json` | Recommendations |
| `skills.json` | Skills |
| `summary.json` | Profile summary |
| `training.json` | Training |

The landing page template is `src/index.ejs`; the portfolio and resume templates are in `src/templates/`, with shared partials in `src/partials/`. Styles are in `src/scss/`, and images and other visual assets are in `src/img/`.

After updating content or styles, run `npm run build` to generate the updated site.

Run the tests with `npm test`.
