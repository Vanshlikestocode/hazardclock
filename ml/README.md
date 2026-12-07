# The category suggestion

A logistic regression over words and word pairs, plus safety rules. The more urgent answer is shown. `npm run train` rebuilds `src/lib/triage-weights.json` and `src/lib/triage-results.json`; it uses no outside service.

| File | What it is |
| --- | --- |
| `train.json` | 360 invented reports, written by an AI from the government's published criteria. The only data used to fit the model, choose its thresholds and write the rules |
| `test_gov.json` | 37 scenarios from MHCLG guidance (Open Government Licence v3.0) |
| `test_independent.json` | 150 invented reports, written by a separate AI told to make them hard |

| On text it had never seen | Government (37) | Hard set (150) |
| --- | --- | --- |
| Emergencies it failed to call emergencies | 2 of 17 | 10 of 60 |
| Emergency or significant reports it called neither | 0 of 29 | 4 of 105 |
| Routine reports it flagged anyway | 8 of 8 | 31 of 45 |
| Exactly right | 18 of 37 | 90 of 150 |

Limits: no real tenants' reports, no housing professional has checked the labels, and five of the government's damp scenarios had been read before the rules were written. The test sets were scored twice: a code review later found that a phrase like "no smoke alarm" could hide a danger, and fixing that changed one answer in the hard set. If the model changes after looking at these test sets, they are no longer a fair test, so write new ones.
