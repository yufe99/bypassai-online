#!/usr/bin/env python3
"""Sync this directory (the live source of bypassai.online) to GitHub
yufe99/bypassai-online in ONE commit via the Git Data API.

Standing process (2027-01-01): every fix = build.py -> deploy.py production
(wrangler direct upload to CF Pages project zodiac-test) -> run this script.
Cloudflare does NOT auto-sync from this repo: the Pages project's git source
is the legacy yufe99/zodiac-test repo (auto-deploy disabled 2027-01-01 to
prevent an old push rolling production back). Never push site code to
yufe99/zodiac-test.

Remote-only files (e.g. .github/workflows/shipsite-check.yml) are preserved
via base_tree. Credential: custom.github surrogate only.
Usage: sync_github.py [--check] [commit message]
"""
import base64, hashlib, json, os, sys, urllib.error, urllib.request
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_json_response

API = "https://api.github.com/repos/yufe99/bypassai-online"
ROOT = os.path.dirname(os.path.abspath(__file__))
EXCL = {"__pycache__", ".wrangler", "hidden-checks", "shots", ".git"}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a): raise RuntimeError("redirect refused")

def call(method, url, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("User-Agent", "Muse-github-connector")
    if data: req.add_header("Content-Type", "application/json")
    add_surrogate_to_request(req, "custom.github", allowed_hosts=["api.github.com"])
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=180) as r:
            return r.status, read_json_response(r)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {url} -> {e.code}: {e.read().decode('utf-8','replace')[:400]}")

def local_files():
    out = {}
    for dp, dns, fns in os.walk(ROOT):
        dns[:] = [d for d in dns if d not in EXCL]
        for f in fns:
            p = os.path.join(dp, f)
            out[os.path.relpath(p, ROOT)] = open(p, "rb").read()
    return out

def main():
    check = "--check" in sys.argv
    msg = " ".join(a for a in sys.argv[1:] if a != "--check") or "Sync live source from Muse workspace"
    _, ref = call("GET", f"{API}/git/ref/heads/main")
    head = ref["object"]["sha"]
    _, commit = call("GET", f"{API}/git/commits/{head}")
    base_tree = commit["tree"]["sha"]
    _, tree = call("GET", f"{API}/git/trees/{base_tree}?recursive=1")
    remote = {t["path"]: t["sha"] for t in tree["tree"] if t["type"] == "blob"}
    local = local_files()
    changed = []
    for rel, data in sorted(local.items()):
        sha = hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()
        if remote.get(rel) != sha:
            changed.append(rel)
    only_remote = sorted(set(remote) - set(local))
    print(f"HEAD {head[:8]} local {len(local)} remote {len(remote)} "
          f"changed {len(changed)} remote-only(kept) {only_remote}")
    if check or not changed:
        print("check only / nothing to push" if check else "already in sync")
        return
    entries = []
    for rel in changed:
        _, blob = call("POST", f"{API}/git/blobs",
                       {"content": base64.b64encode(local[rel]).decode(), "encoding": "base64"})
        entries.append({"path": rel, "mode": "100644", "type": "blob", "sha": blob["sha"]})
    _, new_tree = call("POST", f"{API}/git/trees", {"base_tree": base_tree, "tree": entries})
    _, new_commit = call("POST", f"{API}/git/commits",
                         {"message": msg, "tree": new_tree["sha"], "parents": [head]})
    call("PATCH", f"{API}/git/refs/heads/main", {"sha": new_commit["sha"]})
    print(f"pushed {len(changed)} files in commit {new_commit['sha'][:8]}")

if __name__ == "__main__":
    main()
