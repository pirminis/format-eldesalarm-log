#!/usr/bin/env python3
"""Extract the topology of format-eldesalarm-log into topology.json.

    python3 analysis/format-eldesalarm-log/extract_topology.py   (run from the workspace root)

The system is one userscript, so its "modules" are the pipeline stages inside the script's single function,
found by code anchors (the metadata block, the two for-loops, the sort call, the innerHTML write and the two
helper functions), not by fixed line numbers. Stages are linked by data flow: stage B depends on stage A when B
reads a shared variable that A (the latest earlier stage to do so) wrote. The page, Tampermonkey, the update
channel, the test runner and the fixture are added from what the metadata block and the test file say.

Only one leaf carries the script's file name (the script's entry node), so no two leaves share a location.
Standard library only. Writes analysis/format-eldesalarm-log/topology.json and prints a summary.
"""
import json
import os
import re
import sys

SYSTEM = "format-eldesalarm-log"
SOURCE = os.path.join("legacy", SYSTEM)
SCRIPT = "format-eldesalarm-log.user.js"
TEST = "test/format-eldesalarm-log.test.js"
FIXTURE = "test/fixtures/gate.log"  # lives in the workspace (this branch), not in the legacy copy
OUT = os.path.join("analysis", SYSTEM, "topology.json")


def read_lines(path):
    with open(path, encoding="utf-8") as handle:
        return handle.read().split("\n")


def code_loc(lines, ranges):
    """Non-blank, non-comment lines in the 1-based inclusive ranges."""
    count = 0
    for first, last in ranges:
        for line in lines[first - 1:last]:
            stripped = line.strip()
            if stripped and not stripped.startswith("//"):
                count += 1
    return count


def find(lines, pattern, start=1):
    """1-based number of the first line at or after start matching pattern."""
    regex = re.compile(pattern)
    for number in range(start, len(lines) + 1):
        if regex.search(lines[number - 1]):
            return number
    raise ValueError(f"anchor not found: {pattern}")


def block_end(lines, start):
    """1-based line where the brace block opened on line start closes."""
    depth = 0
    for number in range(start, len(lines) + 1):
        code = re.sub(r"(['\"`]).*?\1|/(?:\\.|[^/\\])+/[gimsuy]*", "", lines[number - 1])
        depth += code.count("{") - code.count("}")
        if depth == 0 and number > start or (depth == 0 and "{" in code and "}" in code):
            return number
    raise ValueError(f"unclosed block at line {start}")


def metadata(lines):
    first = find(lines, r"^// ==UserScript==")
    last = find(lines, r"^// ==/UserScript==", first)
    keys = {}
    for line in lines[first:last - 1]:
        match = re.match(r"^//\s*@(\S+)\s+(.*)$", line)
        if match:
            keys.setdefault(match.group(1), []).append(match.group(2).strip())
    return (first, last), keys


def stages(lines):
    """Stage id -> (name, ranges). Ranges are 1-based and inclusive."""
    iife = find(lines, r"^\(function\(")
    iife_end = find(lines, r"^\}\)\(", iife)
    join_start = find(lines, r"^\s*for \(", iife)
    join_end = block_end(lines, join_start)
    parse_start = find(lines, r"^\s*for \(", join_end + 1)
    parse_end = block_end(lines, parse_start)
    sort_line = find(lines, r"\.sort\(", parse_end + 1)
    render_end = find(lines, r"\.innerHTML\s*=", sort_line)
    format_date = find(lines, r"^\s*function formatDate\(", render_end)
    compare = find(lines, r"^\s*function compareDates\(", render_end)
    return {
        "mod:bootstrap": ("Bootstrap and input", [(iife + 2, join_start - 1)]),  # iife + 1 is 'use strict'
        "mod:join": ("Line joining", [(join_start, join_end)]),
        "mod:parse": ("Entry parsing", [(parse_start, parse_end), (format_date, block_end(lines, format_date))]),
        "mod:sort": ("Sorting", [(sort_line, sort_line), (compare, block_end(lines, compare))]),
        "mod:render": ("Rendering", [(sort_line + 1, render_end)]),
    }, (iife, iife_end)


def shared_variables(lines, ranges):
    """Names declared with const/let in the bootstrap stage, and whether each has a real (non-empty) value."""
    names = {}
    for first, last in ranges:
        for line in lines[first - 1:last]:
            match = re.match(r"^\s*(?:const|let)\s+(\w+)\s*=\s*(.+?);?\s*$", line)
            if match:
                empty = match.group(2).strip() in ("[]", "''", '""', "false", "true", "0", "1", "{}")
                names[match.group(1)] = not empty
    return names


def uses(lines, ranges, name):
    """(writes, reads) of a shared variable inside the ranges.

    A bare name that is followed by ':' is an object key, not the variable. `x.push(` only writes. `x.sort(`
    reorders x in place, so it reads and writes. `x += ...` reads and writes. `x.prop = ...` reads x (it needs
    the object) and writes through it. A `let`/`const` line is checked on its right-hand side only.
    """
    writes = reads = False
    name_re = re.escape(name)
    word = re.compile(rf"(?<![\w.]){name_re}\b(?!\s*:)")
    plain_write = re.compile(rf"(?<![\w.]){name_re}\s*=(?!=)")
    append = re.compile(rf"(?<![\w.]){name_re}\.push\(")
    read_write = re.compile(rf"(?<![\w.]){name_re}(?:\s*\+=|\.sort\(|\.\w+\s*=(?!=))")
    for first, last in ranges:
        for line in lines[first - 1:last]:
            declaration = re.match(r"^\s*(?:const|let)\s+\w+\s*=(.*)$", line)
            if declaration:
                line = declaration.group(1)
            if read_write.search(line):
                writes = reads = True
            elif plain_write.search(line):
                writes = True
                reads = reads or bool(word.search(plain_write.sub("", line)))
            elif append.search(line):
                writes = True
                reads = reads or bool(word.search(append.sub("", line)))
            elif word.search(line):
                reads = True
    return writes, reads


def main():
    lines = read_lines(os.path.join(SOURCE, SCRIPT))
    test_lines = read_lines(os.path.join(SOURCE, TEST))
    (meta_first, meta_last), keys = metadata(lines)
    stage_map, (iife, iife_end) = stages(lines)
    order = list(stage_map)
    variables = shared_variables(lines, stage_map["mod:bootstrap"][1])

    edges, notes = [], []

    def edge(source, target, kind):
        if {"source": source, "target": target, "kind": kind} not in edges:
            edges.append({"source": source, "target": target, "kind": kind})

    # Data flow between stages through the closure's shared variables.
    last_writer = {name: "mod:bootstrap" for name, has_value in variables.items() if has_value}
    flow = []
    for stage in order[1:]:
        for name in variables:
            writes, reads = uses(lines, stage_map[stage][1], name)
            if reads and name in last_writer and last_writer[name] != stage:
                edge(last_writer[name], stage, "call")
                flow.append(f"{last_writer[name]} -> {stage} via {name}")
            if writes:
                last_writer[name] = stage

    # The page: read by the stage holding innerText, written by the stage holding innerHTML.
    for stage in order:
        text = "\n".join("\n".join(lines[a - 1:b]) for a, b in stage_map[stage][1])
        if ".innerText" in text:
            edge(stage, "screen:getlog", "read")
        if ".innerHTML" in text:
            edge(stage, "screen:getlog", "write")

    edge("mod:script", "mod:bootstrap", "call")
    edge("job:tampermonkey", "mod:metadata", "read")
    edge("job:tampermonkey", "mod:script", "dispatch")
    if keys.get("updateURL") or keys.get("downloadURL"):
        edge("job:tampermonkey", "ds:github-raw", "read")

    test_text = "\n".join(test_lines)
    dynamic = len(re.findall(r"new Function\(", test_text))
    if dynamic and SCRIPT in test_text:
        edge("job:node-test", "mod:script", "dispatch")
    fixture_used = "fixtures" in test_text

    def stage_node(stage_id):
        name, ranges = stage_map[stage_id]
        spans = ", ".join(f"{a}-{b}" if a != b else f"{a}" for a, b in ranges)
        return {"id": stage_id, "name": name, "kind": "module", "language": "javascript",
                "loc": code_loc(lines, ranges), "lines": f"{SCRIPT}:{spans}"}

    fixture_exists = os.path.isfile(FIXTURE)
    root = {
        "id": "sys", "name": SYSTEM, "kind": "system",
        "children": [
            {"id": "dom:delivery", "name": "Delivery", "kind": "domain", "children": [
                {"id": "job:tampermonkey", "name": "Tampermonkey", "kind": "job"},
                {"id": "mod:metadata", "name": "Metadata block", "kind": "module", "language": "javascript",
                 "loc": meta_last - meta_first + 1, "lines": f"{SCRIPT}:{meta_first}-{meta_last}"},
                {"id": "ds:github-raw", "name": "GitHub raw file on master", "kind": "datastore"},
            ]},
            {"id": "dom:runtime", "name": "Userscript run", "kind": "domain", "children": [
                {"id": "mod:script", "name": "Script entry (IIFE)", "kind": "module", "language": "javascript",
                 "loc": code_loc(lines, [(iife, iife), (iife + 1, iife + 1), (iife_end, iife_end)]), "file": SCRIPT,
                 "lines": f"{SCRIPT}:{iife}-{iife_end}"},
            ] + [stage_node(stage) for stage in order]},
            {"id": "dom:page", "name": "Eldes portal", "kind": "domain", "children": [
                {"id": "screen:getlog", "name": "Log view page", "kind": "screen"},
            ]},
            {"id": "dom:test", "name": "Tests", "kind": "domain", "children": [
                {"id": "job:node-test", "name": "node --test", "kind": "job", "file": TEST},
            ] + ([{"id": "ds:fixture", "name": "Anonymized real log", "kind": "datastore", "file": FIXTURE}]
                 if fixture_exists else [])},
        ],
    }

    leaves = {}

    def collect(node):
        if node.get("children"):
            for child in node["children"]:
                collect(child)
        elif node["kind"] != "system":
            leaves[node["id"]] = node

    collect(root)
    bad = [e for e in edges if e["source"] not in leaves or e["target"] not in leaves]
    if bad:
        raise SystemExit(f"edge endpoint is not a leaf: {bad[0]}")
    files = [n["file"] for n in leaves.values() if n.get("file")]
    if len(files) != len(set(files)):
        raise SystemExit("two leaves share a file")

    entry_points = ["mod:script", "job:node-test"]
    inbound = {e["target"] for e in edges}
    dead_ends = [i for i, n in leaves.items() if n["kind"] == "module" and i not in inbound and i not in entry_points]

    missing_keys = [k for k in ("grant", "run-at", "noframes") if k not in keys]
    unused_param = re.search(r"^\(function\((\w+)\)", lines[iife - 1])
    unused = unused_param.group(1) if unused_param and len(re.findall(rf"\b{unused_param.group(1)}\b", "\n".join(lines))) == 1 else None
    shared = [name for name in variables]

    observations = [
        f"One function, no seams: the {len(order)} stages are blocks of one immediately-run function that share "
        f"{len(shared)} closure variables ({', '.join(shared)}). Nothing can be called or tested on its own; "
        "the test has to run the whole file. Extraction candidates: Line joining plus Entry parsing as a pure "
        "parse(text) function, and Rendering as render(entries).",
        "Line joining is the single point of failure: it pairs lines by odd/even index, and its one-line rule "
        "(skipLineJoinPattern) is a second copy of knowledge that the parsing patterns also hold. Both live in "
        "Bootstrap and must be changed together.",
        "The log view page is both the only input (innerText) and the only output (innerHTML). The write replaces "
        "the page even when no row was parsed, and inserts the log text unescaped.",
        f"The update channel is the raw file on master ({len(keys.get('updateURL', []))} @updateURL, "
        f"{len(keys.get('downloadURL', []))} @downloadURL); @version is {keys.get('version', ['?'])[0]}. "
        f"Missing from the metadata: {', '.join('@' + k for k in missing_keys) or 'nothing'}.",
        f"The test reaches the script only through {dynamic} dynamic call(s) (new Function over the file's text), "
        "resolved here to the script by its file path. "
        + ("The anonymized real log is not read by any test yet." if fixture_exists and not fixture_used else ""),
    ]
    if unused:
        observations.append(f"Dead code inside a stage: the function parameter `{unused}` is never used, and "
                            "`checkValue` gets a starting value that is never read.")

    flows = [
        {"name": "Read the gate log as a table", "persona": "Gate administrator",
         "description": "An administrator opens a device's log page and sees who opened the gate, when, and from which phone, oldest first.",
         "steps": [
             {"label": "Open the log view page in the Eldes portal", "nodes": ["screen:getlog"]},
             {"label": "Tampermonkey recognizes the page and starts the script", "nodes": ["job:tampermonkey", "mod:metadata", "mod:script"]},
             {"label": "Read the raw log text from the page", "nodes": ["mod:bootstrap", "screen:getlog"]},
             {"label": "Rejoin entries the page wrapped onto two lines", "nodes": ["mod:join"]},
             {"label": "Pick out date, event and phone from each entry", "nodes": ["mod:parse"]},
             {"label": "Put the entries in time order", "nodes": ["mod:sort"]},
             {"label": "Replace the page with the table", "nodes": ["mod:render", "screen:getlog"]},
         ]},
        {"name": "Spot failed calls and new users", "persona": "Gate administrator",
         "description": "An administrator checks the same table for calls the gate refused and for users that were added.",
         "steps": [
             {"label": "Keep one-line 'Auth. failed' and 'W:' entries whole", "nodes": ["mod:join"]},
             {"label": "Read a refused call like any other call", "nodes": ["mod:parse"]},
             {"label": "Turn 'W: User ... added' into an 'Added user' row", "nodes": ["mod:parse"]},
             {"label": "Show them in time order among the calls", "nodes": ["mod:sort", "mod:render"]},
         ]},
        {"name": "Get a new version of the script", "persona": "Gate administrator",
         "description": "An administrator who installed the script receives each fix without doing anything.",
         "steps": [
             {"label": "Tampermonkey checks the update address in the header", "nodes": ["job:tampermonkey", "mod:metadata"]},
             {"label": "It finds a higher @version in the raw file on master", "nodes": ["ds:github-raw"]},
             {"label": "It installs the new file and runs it on the next log page", "nodes": ["job:tampermonkey", "mod:script"]},
         ]},
    ]

    topology = {"system": SYSTEM, "root": root, "edges": edges, "entryPoints": entry_points,
                "deadEnds": dead_ends, "observations": observations, "flows": flows}

    existing = {}
    if os.path.isfile(OUT):
        with open(OUT, encoding="utf-8") as handle:
            for node in [n for n in _leaves(json.load(handle)["root"])]:
                if node.get("description"):
                    existing[node["id"]] = node["description"]
    for node_id, text in existing.items():  # keep descriptions merged by describe_nodes.py
        if node_id in leaves:
            leaves[node_id]["description"] = text

    with open(OUT, "w", encoding="utf-8") as handle:
        json.dump(topology, handle, indent=1)
        handle.write("\n")

    print(f"{SYSTEM}: {len(leaves)} leaves, {len(edges)} edges, {len(flows)} flows -> {OUT}")
    for node_id, node in leaves.items():
        where = node.get("lines") or node.get("file") or "(external)"
        print(f"  {node['kind']:<9} {node_id:<18} loc={str(node.get('loc', '-')):<4} {where}")
    print("data flow between stages:")
    for line in flow:
        print(f"  {line}")
    print(f"entry points: {entry_points}; dead ends: {dead_ends or 'none'}; kept descriptions: {len(existing)}")
    return 0


def _leaves(node):
    if node.get("children"):
        for child in node["children"]:
            yield from _leaves(child)
    elif node.get("kind") != "system":
        yield node


if __name__ == "__main__":
    sys.exit(main())
