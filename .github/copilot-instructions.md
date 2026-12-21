# Resume Workflow

Use [the resume-building skill](skills/resume-building/SKILL.md) to add candidate evidence and tailor this site's resume to a position. Resume content lives in `src/data/*.json`; these records do not have a `state` field. The independent datasets in `src/dataset/*.json` select and order the records rendered for each page. Keep existing datasets and source facts unchanged when creating a job-specific dataset. Store job-posting details in `examples/jobs/`. Run `npm run build` after data or dataset changes.

Use [the resume-review skill](skills/resume-review/SKILL.md) to audit a supplied resume for contradictions, ambiguity, evidence gaps, and interview risks without rewriting it. These skills are focused workflows, not general project instructions.