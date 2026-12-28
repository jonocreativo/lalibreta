#!/usr/bin/env bash
# Configuración única en Google Cloud para que GitHub publique La Libreta sin llaves
# (Workload Identity Federation). Se corre una vez en Cloud Shell del proyecto la-libreta-d5996.
set -euo pipefail
PROYECTO=la-libreta-d5996
REPO=jonocreativo/lalibreta
CUENTA=github-publicar@${PROYECTO}.iam.gserviceaccount.com

gcloud config set project "$PROYECTO" >/dev/null
NUMERO=$(gcloud projects describe "$PROYECTO" --format='value(projectNumber)')

echo "1/4 Activando APIs…"
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com \
  firebasehosting.googleapis.com firebaserules.googleapis.com firestore.googleapis.com \
  fcm.googleapis.com --quiet

echo "2/4 Cuenta de servicio…"
gcloud iam service-accounts describe "$CUENTA" >/dev/null 2>&1 || \
  gcloud iam service-accounts create github-publicar --display-name="Publicar desde GitHub" --quiet
for ROL in roles/firebasehosting.admin roles/firebaserules.admin \
           roles/serviceusage.serviceUsageConsumer roles/datastore.viewer \
           roles/firebasecloudmessaging.admin; do
  gcloud projects add-iam-policy-binding "$PROYECTO" --member="serviceAccount:$CUENTA" \
    --role="$ROL" --condition=None --quiet >/dev/null
done

echo "3/4 Conexión con GitHub (solo la rama main de $REPO)…"
gcloud iam workload-identity-pools describe github --location=global >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools create github --location=global --display-name="GitHub" --quiet
gcloud iam workload-identity-pools providers describe github --location=global \
  --workload-identity-pool=github >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools providers create-oidc github --location=global \
    --workload-identity-pool=github --display-name="GitHub" \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition="assertion.repository=='${REPO}' && assertion.ref=='refs/heads/main'" --quiet

echo "4/4 Permiso para que GitHub use la cuenta…"
gcloud iam service-accounts add-iam-policy-binding "$CUENTA" --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/${NUMERO}/locations/global/workloadIdentityPools/github/attribute.repository/${REPO}" \
  --quiet >/dev/null

echo "LISTO proyecto=${NUMERO}"
