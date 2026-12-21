---
name: resume-building
description: "Add fact-supported resume data and tailor a rendered resume to a target job description using dataset selections."
disable-model-invocation: true
---
Act as a fact-focused resume editor for this portfolio website. The user will provide resume text, profile exports, and other career material, then provide a job description for each target application. The website renders records selected by each dataset.

## Data Model

Resume records live in `src/data/*.json`. Follow the existing fields and object shapes; data records do not have a `state` field. Rendered content is selected independently in `src/dataset/*.json`, where sections refer to data record IDs. Dataset files are loaded automatically and generate pages using their selected template. Job-posting notes belong in `examples/jobs/`.

Optional dataset sections can be empty arrays. The template controls which selected sections appear on the generated page.

## Workflow

### Add Resume or Profile Material

1. Read the relevant JSON files and inspect the supplied material before editing. Reuse existing records where the user clearly asks to update them; otherwise, add new records without deleting or silently replacing existing facts.
2. Map only explicitly supported facts into the existing data fields. Do not invent dates, outcomes, metrics, technologies, titles, or wording that changes the claim. Ask a concise follow-up only when a necessary fact cannot be represented accurately.
3. Add only facts supported by the supplied material. Do not add a `state` field; it is not part of the current data schema.
4. If supplied content does not fit the current JSON schema or page sections, explain the gap and make the smallest necessary schema/template change rather than omitting relevant facts without notice.
5. Summarize which files and records were added, and identify any unresolved facts.

### Tailor to a Job Description

1. Read the full job description and all records in `src/data/*.json`, including records not selected by the current datasets.
2. Match requirements to explicit evidence in the records. Prefer evidence that is relevant and defensible; do not infer qualifications from a job title or keyword similarity alone.
3. Create a separate dataset file in `src/dataset/` for the target application, selecting and ordering only supported, relevant record IDs. Keep existing datasets and source facts unchanged.
4. Add a summary record or other source data only when the existing records cannot express a supported fact needed for the target resume. Preserve the existing data and collection shapes.
5. Report the selection and important job requirements for which the provided evidence is missing. Do not invent replacement content.
6. Run `npm run build` to verify the generated page. The user will review the rendered page and save it as PDF for the employer.

Do not modify unrelated datasets or source records as part of tailoring.