# Recorded API runs

These snapshots were recorded from the Express API in Docker on 2026-12-16 using real `gemini-3.5-flash-lite` candidate requests. The inputs, raw outputs, durations, and error states are the actual API responses. No Judge was connected, so none contains scores or a winner.

| File | Input | Candidate A | Candidate B | Overall result |
| --- | --- | --- | --- | --- |
| [e596668b-4d3a-47bf-83d3-ec3b59110fa9.json](e596668b-4d3a-47bf-83d3-ec3b59110fa9.json) | Recursion | done | done | partial; Judge not connected |
| [11f1c65a-2014-4a24-8f63-66d05c50513b.json](11f1c65a-2014-4a24-8f63-66d05c50513b.json) | Arabic/English Unicode | done | done | partial; Judge not connected |
| [b167057a-6ca4-41d8-a73f-01b4afbaa0fb.json](b167057a-6ca4-41d8-a73f-01b4afbaa0fb.json) | Arabic/English Unicode | error | done | partial; B's output preserved, Judge skipped |
| [cea1e45d-a75e-4f4d-b236-de264bf8634e.json](cea1e45d-a75e-4f4d-b236-de264bf8634e.json) | Arabic/English Unicode | error | error | failed; Judge skipped |

The failed requests are preserved rather than replaced with successful outputs. The final successful Unicode run was recorded after disabling SDK automatic continuation. Earlier snapshots retain the error categories returned by the version running when they were recorded.

These files demonstrate the candidate pipeline and its failure behavior. They do not demonstrate Judge scoring, randomized presentation, or the frontend. Once your teammate connects those parts, record new full-pipeline runs before the final submission.
