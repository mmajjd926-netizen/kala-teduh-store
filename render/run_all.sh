#!/bin/bash
# Renders everything the store ships. Resumable: existing PNGs are skipped. Low priority.
cd "$(dirname "$0")"; mkdir -p out; export THREADS=${THREADS:-4}; PY=${PY:-../.tmp/bpy/bin/python}
R() { nice -n 19 $PY scene.py out "$@" 2>&1 | grep -E "DONE|Error|error"; }
R 1920 32 hero:day:wide hero:night:wide
R 1080 32 hero:day:tall hero:night:tall
R 820 32 pagi:cobalt:main embun:celadon:main ambang:celadon:main seduh:ink:main hujan:ink:main bulan:celadon:main kerikil:cobalt:main angin:ink:main dal:porcelain:main cincin:moss:main senja:butter:main jamur:persimmon:main asap:ink:main hadiah:persimmon:main
R 820 32 pagi:persimmon:main pagi:celadon:main embun:cobalt:main embun:sand:main ambang:ink:main seduh:persimmon:main seduh:porcelain:main hujan:cobalt:main hujan:celadon:main bulan:cobalt:main bulan:sand:main kerikil:moss:main angin:moss:main dal:celadon:main cincin:cobalt:main cincin:persimmon:main senja:porcelain:main senja:ink:main jamur:butter:main jamur:celadon:main asap:celadon:main hadiah:cobalt:main hadiah:celadon:main
R 820 28 pagi:cobalt:top pagi:cobalt:macro embun:celadon:top embun:celadon:macro ambang:celadon:top ambang:celadon:macro seduh:ink:top seduh:ink:macro hujan:ink:top hujan:ink:macro bulan:celadon:top bulan:celadon:macro kerikil:cobalt:top kerikil:cobalt:macro angin:ink:top angin:ink:macro dal:porcelain:top dal:porcelain:macro cincin:moss:top cincin:moss:macro senja:butter:top senja:butter:macro jamur:persimmon:top jamur:persimmon:macro asap:ink:top asap:ink:macro hadiah:persimmon:top hadiah:persimmon:macro
echo ALL_DONE
