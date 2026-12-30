#!/bin/bash
# Run in Google Cloud Shell to put the newest version on https://harbour-100.web.app
cd "$(dirname "$0")" && git pull -q; firebase deploy --only hosting,firestore:rules --project harbour-100 --non-interactive; echo FINISHED
