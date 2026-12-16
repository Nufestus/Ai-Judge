# Backend examples

`recursion.json` and `unicode.json` are input files for `POST /api/runs`.

To record a real response, start the API and run these commands from `server/`:

```sh
npm run sample -- examples/recursion.json
npm run sample -- examples/unicode.json
```

The recorder calls the real HTTP endpoints and saves the returned run to `server/samples/<run_id>.json`. The directory is created automatically. It records failures as failures and never invents outputs or Judge results. A successful integrated run is `completed` and includes the six scores, verdict, winner or tie, randomized order, recheck flag, and both model IDs. A failed run caused by missing credentials does not verify Gemini access.

Set `API_BASE_URL` when the API is running at a different address, for example:

```sh
API_BASE_URL=http://127.0.0.1:4100 npm run sample -- examples/recursion.json
```

Review saved task text, prompts, and outputs before committing samples. No credentials are included in the API response.
