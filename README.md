# Omluno keyring

The public signing keys Omluno's releases are checked against, served at **https://keys.omluno.com**.

> **The files here are example data for now.** No server trusts these keys and they sign nothing real.

| File | What it is |
|---|---|
| [`answerik/keyring.json`](public/answerik/keyring.json) | The keys that may sign Answerik releases: who, for which channel (`prod` for production releases, `dev` for development releases), and keys no longer trusted |
| [`answerik/keyring.json.sig`](public/answerik/keyring.json.sig) | The root key's signature over the exact bytes of `keyring.json` (ECDSA P-256 over SHA-256, base64) |
| [`answerik/root.pub`](public/answerik/root.pub) | The root key's public half. It only ever signs the keyring, never a release |

## How a server uses it

1. It downloads `keyring.json` and `keyring.json.sig` (from here, or the copy inside each release).
2. It checks the signature against the root key **built into its update agent**. A list that isn't signed by that key is ignored.
3. It accepts the list only if its `version` is higher than the one it already has, so an older list can't be replayed.
4. A release then installs only if its `release.json` is signed by a key in `keys` for that channel and not listed under `removed`.

Where the files are hosted doesn't need to be trusted: anyone can copy them, but only the root key can produce a list servers accept.

## Check it yourself

```sh
curl -sO https://keys.omluno.com/answerik/keyring.json
curl -sO https://keys.omluno.com/answerik/keyring.json.sig
curl -sO https://keys.omluno.com/answerik/root.pub
openssl dgst -sha256 -verify root.pub -signature <(base64 -d keyring.json.sig) keyring.json
```

Root key fingerprint (SHA-256 of its public key, DER): `9ceb8489a90669489164a971211ef990d4650c932084df636fdee43fe6cbb5a9`

## Changes

Every change to the list is a commit in this repository, with a higher `version` in `keyring.json`.

## Layout

`public/` is exactly what keys.omluno.com serves (a Cloudflare Worker with static files, `wrangler.jsonc`); everything else in this repository is not served.
