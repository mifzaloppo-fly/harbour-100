#!/bin/bash
# Run once in Google Cloud Shell: switches on player accounts (username and password) and their saved games.
cd "$(dirname "$0")" && git pull -q; P=harbour-100; clear
gcloud services enable firestore.googleapis.com identitytoolkit.googleapis.com firebaserules.googleapis.com --project $P 2>&1 | tail -2
gcloud firestore databases create --location=asia-southeast1 --type=firestore-native --project $P 2>&1 | tail -2
firebase apps:list WEB --project $P 2>&1 | grep -q "1:" || firebase apps:create WEB "Harbour 100" --project $P 2>&1 | tail -3
echo "--- firebase $(firebase --version)"
firebase deploy --only auth --project $P --non-interactive 2>&1 | tail -4
T=$(gcloud auth print-access-token); U="https://identitytoolkit.googleapis.com/admin/v2/projects/$P/config"
curl -s -X PATCH "$U?updateMask=signIn.email.enabled,signIn.email.passwordRequired" -H "Authorization: Bearer $T" -H "x-goog-user-project: $P" -H "Content-Type: application/json" -d '{"signIn":{"email":{"enabled":true,"passwordRequired":true}}}' | tr -d '\n ' | cut -c1-300; echo
firebase deploy --only firestore:rules,hosting --project $P --non-interactive 2>&1 | tail -4
echo SETUP FINISHED
