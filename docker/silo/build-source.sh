#!/bin/sh
# Disposable development builds from two unsigned, unreleased PGSTY commits.
set -eu
export GOTOOLCHAIN=local GOWORK=off GOENV=off GOPROXY=https://proxy.golang.org GOSUMDB=sum.golang.org CGO_ENABLED=0
unset GOPRIVATE GONOSUMDB GONOPROXY
test "$(go env GOVERSION)" = go1.27.5
work=$PWD
mkdir -p "$work/out/licenses/mcli" "$work/out/bin"
case "$1" in
silo)
    pkg=github.com/minio/minio
    source=github.com/pgsty/silo
    version=v0.0.0-20261209120507-d4f764d56922
    revision=d4f764d56922cc62f2a935cb04328dc46e34d162
    stamp=2026-12-09T12:05:07Z
    sum='h1:xywDtXPF/M+J8xEI/Ate3GShLy329V7wWTZPbC55VEE='
    modsum='h1:RvU9xqSwSg5bifDK5ZiwrDUf0VUI1708juJ3xkwsZcE='
    notices=licenses
    ;;
mcli)
    pkg=github.com/minio/mc
    source=github.com/pgsty/mc
    version=v0.0.0-20261209120436-b63e7db00f9b
    revision=b63e7db00f9becd4e998cdc9ba2c7ba4431e57c8
    stamp=2026-12-09T12:04:36Z
    sum='h1:Ch3C7agjSKWM1y395OsZXhFIy1dBr1h4k2zYt7A5sPw='
    modsum='h1:lOLpX8/YIxjiwbxxFlQpWEd6tfQoG57pakPC3Ru8XPw='
    notices=licenses/mcli
    ;;
*) exit 1 ;;
esac
mkdir -p "$work/$1"
cd "$work/$1"
case "$2" in
fetch)
    go mod download -json "$source@$version" > source.json
    grep -Fq "\"Sum\": \"$sum\"" source.json
    grep -Fq "\"GoModSum\": \"$modsum\"" source.json
    grep -Fq "\"Hash\": \"$revision\"" source.json
    dir="$(go env GOMODCACHE)/$source@$version"
    cp "$dir"/LICENSE "$dir"/NOTICE "$dir"/CREDITS "$work/out/$notices/"
    chmod u+w "$work/out/$notices"/*
    cp "$dir"/go.mod "$dir"/go.sum .
    chmod u+w go.mod go.sum
    # Keep the fork's dependency graph, including its replace directives.
    # Name the actual source and version in the Go binary's module metadata.
    go mod edit -module="local.invalid/$1" -require="$pkg@$version" -replace="$pkg=$source@$version"
    printf '%s %s %s\n%s %s/go.mod %s\n' "$source" "$version" "$sum" "$source" "$version" "$modsum" >> go.sum
    go mod download
    go mod verify
    ;;
build)
    export GOPROXY=off
    tag=DEVELOPMENT.$(echo "$stamp" | tr : -)
    short=$(printf '%.12s' "$revision")
    flags="-s -w -X $pkg/cmd.Version=$stamp -X $pkg/cmd.CopyrightYear=2026 -X $pkg/cmd.ReleaseTag=$tag -X $pkg/cmd.CommitID=$revision -X $pkg/cmd.ShortCommitID=$short"
    go build -mod=readonly -trimpath -tags=kqueue -ldflags="$flags" -o "$work/out/bin/$1" "$pkg"
    go version -m "$work/out/bin/$1" > metadata.txt
    grep -Fq "$version" metadata.txt
    grep -Fq "$sum" metadata.txt
    grep -Fq 'go1.27.5' metadata.txt
    grep -Fq "golang.org/x/net$(printf '\t')v0.64.0" metadata.txt
    ;;
*) exit 1 ;;
esac
