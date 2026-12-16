# Recorded API runs

These snapshots were recorded on 2026-12-16 using real `gemini-3.5-flash-lite` candidate requests. The first four were captured from the earlier backend in Docker before the Judge was connected. The inputs, raw outputs, durations, and error states are the actual API responses. The two later browser submissions used the integrated production app and encountered Gemini 503 responses before judging could start.

| File | Input | Candidate A | Candidate B | Overall result |
| --- | --- | --- | --- | --- |
| [e596668b-4d3a-47bf-83d3-ec3b59110fa9.json](e596668b-4d3a-47bf-83d3-ec3b59110fa9.json) | Recursion | done | done | partial; Judge not connected |
| [11f1c65a-2014-4a24-8f63-66d05c50513b.json](11f1c65a-2014-4a24-8f63-66d05c50513b.json) | Arabic/English Unicode | done | done | partial; Judge not connected |
| [b167057a-6ca4-41d8-a73f-01b4afbaa0fb.json](b167057a-6ca4-41d8-a73f-01b4afbaa0fb.json) | Arabic/English Unicode | error | done | partial; B's output preserved, Judge skipped |
| [cea1e45d-a75e-4f4d-b236-de264bf8634e.json](cea1e45d-a75e-4f4d-b236-de264bf8634e.json) | Arabic/English Unicode | error | error | failed; Judge skipped |
| [4f92c9ea-5fc4-419e-bed1-370a6fbd54d3.json](4f92c9ea-5fc4-419e-bed1-370a6fbd54d3.json) | Browser arithmetic run | done | error | partial; Gemini 503, Judge skipped |
| [deb93cda-96bc-4db5-bdfa-0f2348c0540d.json](deb93cda-96bc-4db5-bdfa-0f2348c0540d.json) | Browser arithmetic retry | done | error | partial; Gemini 503, Judge skipped |

The failed requests are preserved rather than replaced with successful outputs. The final successful Unicode run was recorded after disabling SDK automatic continuation. Earlier snapshots retain the error categories returned by the version running when they were recorded.

[judge-replay.json](judge-replay.json) records a successful **live Judge-only check** with `gemini-3.1-flash-lite`. It supplied the genuine task and outputs from the recursion run to Anouar's Judge and saved the mapped scores, verdict, winner, and presentation order. Its `verification.mode` explicitly marks it as `judge_only_replay`: it is not a fresh complete API run, and the candidate requests were not repeated. No score or output was invented.

The production frontend was also checked with controlled responses, including the recorded real Judge result, to verify score mapping, order display, JSON download, partial failures, and narrow-screen layout. Fresh full-pipeline browser verification remains limited by the recorded Gemini 503 failures. Record complete API scorecards before final submission when the provider is available.
