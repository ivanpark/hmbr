# 바르미 Master 4 — 2026-12-11 α implementation log

**Scope:** Development branch only. This is an implementation record, not a replacement for 훈민바름 제1–4본 and not a declaration that the Sunday pilot is deployed.

## SOURCE AUDIT / CONTEXT AUDIT

- Directly received: the original Castilia03 handover (§§1–11) and supplementary reconstruction (§§12–18), 2026-12-11.
- Directly inspected on GitHub: `main` at `9161a84f99257ccfa9655ba3026153c13f7d1f1f`, source files `js/engine.js`, `registry.js`, `display.js`, `optical.js`, `connected.js`, `t-variants.js`, `dict.js`, `app.js`, existing tests, `package.json`, `tools/build.mjs`, `tools/check.mjs`, source-data registry and `README.md`.
- Directly inspected textual documents: `docs/BOOK_STATUS_20261012.md`, `docs/CONNECTED_SPEECH.md`, and the introductory part of `docs/HMBR_Book4_Guhyeonbon_20261012.md`. The PDF/DOCX page layouts were **not** re-inspected for this change.
- Prior-context retrieval: 2026-12-11 author decision concerning five codas; older Master 2 architecture distinguishes HMBR visual, Audio Core auditory and MetaVoc data layer.
- External research: the Open WebUI OpenAPI Tool Servers documentation (2026-12-11 retrieval). Documentation support does not establish installed Bridge support or configuration.
- **Not directly inspected:** Castilia01 filesystem, Open WebUI installation, Bridge container/network topology, learner accounts, phones, external tunnel, audio or full dictionaries' IPA correctness. Neither handover substitutes for live verification.

## Author decision preserved

For the five assigned phonemes `/θ ð ʒ tʃ dʒ/`, the author approved onset-form glyphs `ᅅ ᅂ ᅆ ᅉ ᅈ` as **independent coda display elements** at 75% base font size. Jamo identity and structural coda role remain unchanged. The distinction `/tʃ/` versus `/t+s/` remains intact; `캐ᅉ` and `캐ㅊ` are not interchangeable.

**Implementation choice, not a new authored interchange standard:** existing L+V+T* canonical NFD serialization remains `unavailable` for words containing these five codas. The canonicalModel can nevertheless be `complete` and optical visual display `available`. No onset-form glyph is inserted into canonical plain text. A future versioned interchange serialization would need separate author approval.

## Branch implementation

- `js/engine.js`: independently tracks missing positional Unicode form; retains structural mapping and display fallback, does not mislabel these five as phoneme mapping failures.
- `js/display.js`: excludes onset-form coda glyphs from composed cores; absolute 75% sizing.
- `js/connected.js`: evaluates structurally valid input even when its NFD plain text is unavailable; uses affricate-aware boundary tokenization for /tʃ/ and /dʒ/. Connecting a consonant to a following vowel does not, by itself, imply re-syllabification.
- `js/app.js`: renders structurally complete display forms even when NFD serialization is unavailable; NFD copy remains disabled for any record without a canonical string.
- `api/server.mjs`, `api/start.mjs`, `api/lexicon.mjs`, `api/openapi.mjs`: deterministic Node service, source/provenance-aware filesystem dictionary adapter, bearer-token protected OpenAPI integration and bounded JSON requests.
- `pilot.html`, `css/pilot.css`, `js/pilot.js`: separate, public-compatible browser display companion using the original optical SVG renderer and font, without learner account or chat access. URL fragment `#ipa=...` or `#text=...` may prefill a phrase; no API secret is stored in a web page.
- Regression tests: engine codas, 75% display and affricate connected speech, plus API authentication and input handling.

## Run and verify the internal API (after reviewing the branch)

Requires Node.js 22 or newer. Never install an unreviewed pilot branch into the public learner instance.

```sh
git fetch origin barumi-master4-pilot-20261211
git switch --track origin/barumi-master4-pilot-20261211
npm run check
npm test
npm run build
export HMBR_API_TOKEN="$(openssl rand -hex 32)"
node api/start.mjs
```

The service listens on `127.0.0.1:8734` by default. Its `/health` endpoint does not require a token; `/openapi.json` and every `/v1/*` operation require a bearer token. Sample **from the same host**:

```sh
curl -fsS http://127.0.0.1:8734/health
curl -fsS -H "Authorization: Bearer $HMBR_API_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"mode":"ipa","accent":"ga","text":"kætʃ ɪt"}' \
  http://127.0.0.1:8734/v1/connected
```

The endpoints are `GET /health`, `GET /openapi.json`, `GET /v1/capabilities`, `POST /v1/convert`, `POST /v1/connected` and `POST /v1/render`. `/v1/render` returns layout runs, **not a finished raster/SVG image**. The mobile viewer makes the optical drawing in the browser.

If The Bridge runs inside Docker, `localhost` refers to that container, not necessarily the host. The deployment must be checked. For an **unpublished internal container network only**, `HMBR_API_HOST=0.0.0.0` additionally requires `HMBR_INTERNAL_CONTAINER=YES`. No host port must be published to the Internet. This is an opt-in networking escape hatch, **not** a recommendation to expose the service publicly.

## The Bridge connection (pending host validation)

Open WebUI documentation describes **Settings → Integrations → OpenAPI Tool Server**, entering the backend-reachable URL, Bearer authentication and `openapi.json` specification. Exact controls in installed v0.14.0 must be checked. The spec exposes `convert_hmbr`, `connected_hmbr` and `render_hmbr_runs`; model tool-calling capability must be tested with an actual tool invocation, not inferred from a normal successful chat.

Create a restricted **learner-facing instance or independently verified permissions** before any Cloudflare Tunnel or similar remote access. No learner should have an account or tool with access to private conversations, MetaFly, Samba, Gavi/ComfyUI, shell or admin settings. Turn on rate and cost limits, test separate learner accounts and verify revocation.

The public HMBR viewer is not an authentication gateway and must not be mistaken for an isolated learner service.

## Sunday acceptance blockers (not completed by repository changes)

1. Real Castilia deployment, startup/restart and Bridge connectivity.
2. Actual native function/tool-call test with API GPT.
3. An authenticated HTTPS learner entrance and account isolation.
4. At least ten individually reviewed travel expressions (source IPA + GA/RP choice); unreviewed dictionary records cannot be presented as verified.
5. Actual iPhone and Android tests of optical glyph sizes and shapes, including five codas.
6. Error, rate-limit, key protection and off-switch checks.
7. Explicit author review before merging to the public main branch, plus separate Book III/II/IV revisions preserving the 2026-10-12 editions.

**Governance:** No new canonical interchange format authorised. No private MP correspondence, study records or credential has been published. The repository's main branch and October 12 PDFs remain unchanged at the time of this record.
