#!/bin/zsh
# Fetches the natural voices into ./Voices: the Kokoro model and the sherpa-onnx engine that runs it. Both are free (Apache 2.0). About 165 MB, once.
set -e
cd "${0:A:h}"
V=2.0.4; M=kokoro-int8-multi-lang-v1_0; E=sherpa-onnx-v$V-osx-arm64-shared; B=https://github.com/k2-fsa/sherpa-onnx/releases/download
S=$(mktemp -d)
get() { curl -fL --progress-bar -o "$S/$1" "$2"; [[ "$(shasum -a 256 "$S/$1" | cut -d' ' -f1)" == "$3" ]] || { echo "$1 is not the file we expect"; exit 1; } }
get model.tar.bz2 "$B/tts-models/$M.tar.bz2" 986f8279096a8feeba7debbb229c9d878cb52caed46ad53279b2a0557bf121d7
get engine.tar.bz2 "$B/v$V/$E.tar.bz2" c90764fa60b1a9df34e67e2770a41d1f55e7e412c0f8a38cf43415b5ab8e028e
mkdir -p "$S/m" "$S/e" Voices/lib
tar -xjf "$S/model.tar.bz2" -C "$S/m" --strip-components 1; tar -xjf "$S/engine.tar.bz2" -C "$S/e" --strip-components 1
cp "$S/m/"{model.int8.onnx,voices.bin,tokens.txt,lexicon-us-en.txt,lexicon-gb-en.txt} Voices/; cp "$S/m/LICENSE" Voices/LICENSE-Apache-2.0.txt
cp "$S/e/lib/"{libonnxruntime,libsherpa-onnx-c-api}.dylib "$S/e/include/sherpa-onnx/c-api/c-api.h" Voices/lib/
echo "Voices are ready in ./Voices"
