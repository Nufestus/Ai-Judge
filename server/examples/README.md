# Backend examples

`recursion.json` and `unicode.json` are input files for `POST /api/runs`.

`run.partial.json` is a **handwritten fixture**, not a real Gemini run. Its outputs, ID, timestamps, and durations are invented for frontend development. It shows the response when both candidates succeed and the Judge is not connected. It contains no Judge scores or winner.

To record a real response, start the API and run these commands from `server/`:

```sh
npm run sample -- examples/recursion.json
npm run sample -- examples/unicode.json
```

The recorder calls the real HTTP endpoints and saves the returned run to `server/samples/<run_id>.json`. The directory is created automatically. It records failures as failures and never adds outputs or a Judge result. `partial` is expected when the candidates succeed and your teammate's Judge is not connected. A failed run caused by missing credentials does not verify Gemini access.

Set `API_BASE_URL` when the API is running at a different address, for example:

```sh
API_BASE_URL=http://127.0.0.1:4100 npm run sample -- examples/recursion.json
```

Review saved task text, prompts, and outputs before committing samples. No credentials are included in the API response.
