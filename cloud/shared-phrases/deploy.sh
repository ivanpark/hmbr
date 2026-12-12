#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
PROJECT="${1:?Usage: bash deploy.sh PROJECT_ID}"
REGION=asia-northeast3
SERVICE=barumi-shared
SA="barumi-phrase-runtime@${PROJECT}.iam.gserviceaccount.com"
BUCKET="${PROJECT}-barumi-phrases"
command -v gcloud >/dev/null
gcloud auth list --filter=status:ACTIVE --format='value(account)' | grep -q . || { echo "Run gcloud auth login first (ADC alone is insufficient)."; exit 1; }
echo "Project: $PROJECT; region: $REGION. Creates Cloud Run, private Storage, secrets and IAM bindings."
echo "Cloud charges are possible. Do not upgrade trial billing. Use a separate Gemini Developer API free-tier key."
read -r -p "Type DEPLOY to continue: " confirm
[[ "$confirm" == DEPLOY ]] || exit 1
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com storage.googleapis.com secretmanager.googleapis.com texttospeech.googleapis.com --project "$PROJECT"
NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
gcloud iam service-accounts describe "$SA" --project "$PROJECT" >/dev/null 2>&1 || gcloud iam service-accounts create barumi-phrase-runtime --project "$PROJECT"
gcloud storage buckets describe "gs://$BUCKET" --project "$PROJECT" >/dev/null 2>&1 || gcloud storage buckets create "gs://$BUCKET" --project "$PROJECT" --location "$REGION" --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" --member="serviceAccount:$SA" --role=roles/storage.objectUser --project "$PROJECT"
gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA" --role=roles/serviceusage.serviceUsageConsumer --condition=None >/dev/null
gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:${NUMBER}-compute@developer.gserviceaccount.com" --role=roles/run.builder --condition=None >/dev/null
if ! gcloud secrets describe barumi-gemini-key --project "$PROJECT" >/dev/null 2>&1; then
  read -r -s -p "Paste Gemini Developer API key (hidden): " KEY; echo
  [[ -n "$KEY" ]] || exit 1
  printf '%s' "$KEY" | gcloud secrets create barumi-gemini-key --project "$PROJECT" --replication-policy=automatic --data-file=-
  unset KEY
fi
if ! gcloud secrets describe barumi-invite --project "$PROJECT" >/dev/null 2>&1; then
  CODE="$(python3 -c 'import secrets; print(secrets.token_urlsafe(24))')"
  printf '%s' "$CODE" | gcloud secrets create barumi-invite --project "$PROJECT" --replication-policy=automatic --data-file=-
  unset CODE
fi
for secret in barumi-gemini-key barumi-invite; do
  gcloud secrets add-iam-policy-binding "$secret" --project "$PROJECT" --member="serviceAccount:$SA" --role=roles/secretmanager.secretAccessor >/dev/null
done
gcloud run deploy "$SERVICE" --source . --region "$REGION" --project "$PROJECT" --service-account "$SA" --allow-unauthenticated --max-instances 1 --min-instances 0 --concurrency 4 --timeout 180 --memory 512Mi --cpu 1 --set-env-vars "PHRASE_BUCKET=$BUCKET,PHRASE_MODEL=gemini-3.5-flash-lite" --set-secrets "GEMINI_API_KEY=barumi-gemini-key:latest,INVITE_CODE=barumi-invite:latest" --quiet
URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --project "$PROJECT" --format='value(status.url)')"
curl --fail --silent --show-error "$URL/health"; echo
curl --fail --silent --show-error "$URL/entries"; echo
echo "SERVICE_URL=$URL"
echo "Send ONLY SERVICE_URL to Navi. Retrieve invitation privately with:"
echo "gcloud secrets versions access latest --secret=barumi-invite --project=$PROJECT"
