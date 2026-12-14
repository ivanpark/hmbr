# Google Cloud reference audio · Castilia01
No credentials, network synthesis or charges are triggered by the public site. Cache is exact text + locale; no accent fallback. Fixed lessons use cached clips automatically; general converter can select Google Cloud cached voice where available. Uncached text still needs a device voice. No arbitrary public synthesis endpoint.

1. Create/select a Google Cloud project, enable billing and Text-to-Speech API. Install Google Cloud CLI on Castilia01. Run `gcloud auth application-default login` (local development ADC; not a server deployment credential).
2. Set quota project: `gcloud auth application-default set-quota-project PROJECT_ID`.
3. From a fresh local checkout, `python3 -m venv ~/.venvs/barumi-tts`, `~/.venvs/barumi-tts/bin/pip install google-cloud-texttospeech`.
4. Dry run: `~/.venvs/barumi-tts/bin/python tools/generate_tts.py`.
5. Generate with explicit authorization and character cap: `~/.venvs/barumi-tts/bin/python tools/generate_tts.py --generate --max-new-chars 50000`. For Thai only add `--locale th-TH`. For one additional exact expression add `--locale en-AU --text 'Where is the hotel?'`.
6. Listen to samples, verify languages, then commit only `assets/tts/*.mp3` and `assets/tts/manifest.json`. Never commit ADC, API keys, OAuth tokens, or private generated audio. The current build already copies assets. The starter manifest is intentionally empty until real audio is generated.
Google's supported voice catalogue and pricing: https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types ; https://cloud.google.com/text-to-speech/pricing ; https://docs.cloud.google.com/text-to-speech/docs/authentication .
For continuous on-demand synthesis a separately authenticated, quota-controlled server endpoint is still needed. Do not expose Google credentials to the browser or a public unlimited synthesis endpoint.
Vietnamese fixed cards: `tools/generate_tts.py --locale vi-VN` dry run; then `--locale vi-VN --generate --max-new-chars 5000`. The exact-text manifest also preserves existing Thai and English audio. `vi-VN-Standard-A` is a Vietnamese synthetic voice, not certified Southern pronunciation.
