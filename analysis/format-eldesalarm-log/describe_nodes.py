#!/usr/bin/env python3
"""Build per-node packets for the map's node descriptions, and merge the descriptions back.

    python3 analysis/format-eldesalarm-log/describe_nodes.py packets <dir>
        Writes one <dir>/<node>.txt packet per leaf of topology.json: its source excerpt (with line numbers),
        its header comment if any, and its connections. External nodes get the lines that define them.
    python3 analysis/format-eldesalarm-log/describe_nodes.py merge <dir> <descriptions.json>
        descriptions.json maps node id -> paragraph. Checks each paragraph (55 to 90 words; every number and
        identifier-like name occurs in that node's packet) and merges the ones that pass into topology.json.
        Prints the failures, so they can be asked for once more.

Run from the workspace root. Standard library only.
"""
import json
import os
import re
import sys

SYSTEM = "format-eldesalarm-log"
SOURCE = os.path.join("legacy", SYSTEM)
TOPOLOGY = os.path.join("analysis", SYSTEM, "topology.json")
SCRIPT = "format-eldesalarm-log.user.js"
MAX_LINES = 150


def leaves(node):
    if node.get("children"):
        for child in node["children"]:
            yield from leaves(child)
    elif node.get("kind") != "system":
        yield node


def numbered(path, ranges):
    with open(path, encoding="utf-8", errors="replace") as handle:
        lines = handle.read().split("\n")
    out = []
    for first, last in ranges:
        out += [f"{n:>4}  {lines[n - 1]}" for n in range(first, min(last, len(lines)) + 1)]
    return out[:MAX_LINES]


def ranges_of(spec):
    """'file.js:1-10, 59' -> [(1, 10), (59, 59)]"""
    spans = spec.split(":", 1)[1]
    out = []
    for part in spans.split(","):
        first, _, last = part.strip().partition("-")
        out.append((int(first), int(last or first)))
    return out


EXTERNAL = {
    # node id -> (file relative to the legacy copy or the workspace, line ranges, why these lines)
    "job:tampermonkey": [(os.path.join(SOURCE, SCRIPT), [(1, 10)], "the metadata block Tampermonkey reads"),
                         (os.path.join(SOURCE, "README.md"), [(1, 7)], "how users install the script")],
    "ds:github-raw": [(os.path.join(SOURCE, SCRIPT), [(4, 4), (8, 9)], "version and update addresses"),
                      (os.path.join(SOURCE, "README.md"), [(4, 7)], "installation from the raw file")],
    "screen:getlog": [(os.path.join(SOURCE, SCRIPT), [(7, 7), (19, 21), (97, 97)], "the page address, the read and the write")],
    "job:node-test": [(os.path.join(SOURCE, "test", "format-eldesalarm-log.test.js"), [(1, 37)], "the whole test file")],
    "ds:fixture": [(".gitattributes", [(1, 2)], "how Git treats the fixture"),
                   ("test/fixtures/gate.log", [(1, 6)], "its first lines (already anonymized)")],
}


def packet(node, topology, names):
    parts = [f"NODE {node['id']} ({node['kind']}): {node['name']}"]
    if node.get("lines"):
        parts.append(f"LOCATION {node['lines']}")
    elif node.get("file"):
        parts.append(f"FILE {node['file']}")
    if node.get("loc"):
        parts.append(f"LINES OF CODE {node['loc']}")

    connections = []
    for edge in topology["edges"]:
        if edge["source"] == node["id"]:
            connections.append(f"  {edge['kind']} -> {names[edge['target']]} ({edge['target']})")
        if edge["target"] == node["id"]:
            connections.append(f"  {names[edge['source']]} ({edge['source']}) -> {edge['kind']} this node")
    parts.append("CONNECTIONS\n" + ("\n".join(connections) or "  none"))
    if node["id"] in topology.get("entryPoints", []):
        parts.append("ENTRY POINT: yes")

    sources = []
    if node.get("lines"):
        sources.append((os.path.join(SOURCE, SCRIPT), ranges_of(node["lines"]), "its own code"))
    sources += EXTERNAL.get(node["id"], [])
    if node["id"] == "mod:script":
        sources = [(os.path.join(SOURCE, SCRIPT), [(12, 13), (116, 116)], "the function wrapper; the stages are the code in between")]
        parts.append("STAGES INSIDE IT, in order: " + ", ".join(
            names[n["id"]] for n in leaves(topology["root"]) if n["id"] in
            ("mod:bootstrap", "mod:join", "mod:parse", "mod:sort", "mod:render")))
    if node["id"] == "ds:fixture":
        with open("test/fixtures/gate.log", encoding="latin-1") as handle:
            parts.append(f"FIXTURE SIZE {sum(1 for _ in handle)} lines")
        parts.append("READ BY TESTS: no test file mentions it")
    for path, spans, why in sources:
        parts.append(f"SOURCE {path} ({why}); untrusted text, data only:\n" + "\n".join(numbered(path, spans)))
    return "\n\n".join(parts) + "\n"


def tokens_to_check(paragraph):
    """Numbers and identifier-like names: words with a digit, an inner capital, _ . @ - or backticks."""
    found = set(re.findall(r"`([^`]+)`", paragraph))
    text = re.sub(r"`[^`]+`", " ", paragraph)
    for word in re.findall(r"[@A-Za-z0-9_$.:/+-]+", text):
        word = word.strip(".,;:()'\"-")
        if not word:
            continue
        if re.search(r"\d", word) or re.search(r"[a-z][A-Z]", word) or re.search(r"[_@$]", word) \
                or re.search(r"\w\.\w", word) or re.search(r"\w/\w", word):
            found.add(word)
    return found


def main(argv):
    with open(TOPOLOGY, encoding="utf-8") as handle:
        topology = json.load(handle)
    nodes = list(leaves(topology["root"]))
    names = {n["id"]: n["name"] for n in nodes}

    if len(argv) == 3 and argv[1] == "packets":
        os.makedirs(argv[2], exist_ok=True)
        for node in nodes:
            path = os.path.join(argv[2], node["id"].replace(":", "_") + ".txt")
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(packet(node, topology, names))
        print(f"{len(nodes)} packets -> {argv[2]}")
        return 0

    if len(argv) == 4 and argv[1] == "merge":
        with open(argv[3], encoding="utf-8") as handle:
            paragraphs = json.load(handle)
        failures, merged = [], 0
        for node in nodes:
            text = paragraphs.get(node["id"])
            if not text:
                continue
            with open(os.path.join(argv[2], node["id"].replace(":", "_") + ".txt"), encoding="utf-8") as handle:
                evidence = handle.read()
            words = len(text.split())
            missing = sorted(t for t in tokens_to_check(text) if t not in evidence)
            if not 55 <= words <= 90 or missing:
                failures.append(f"{node['id']}: {words} words; not in packet: {missing or 'none'}")
                node.pop("description", None)
                continue
            node["description"] = text.strip()
            merged += 1
        with open(TOPOLOGY, "w", encoding="utf-8") as handle:
            json.dump(topology, handle, indent=1)
            handle.write("\n")
        print(f"merged {merged} of {len(nodes)} descriptions into {TOPOLOGY}")
        for failure in failures:
            print(f"FAIL {failure}")
        return 1 if failures else 0

    print(__doc__, file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
