"""Checks the data files before you publish.

Run from the main folder:  python tools/check.py
Needs PyYAML:              pip install pyyaml
"""

import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
PAPER_FIELDS = ["id", "topic", "priority", "name", "title", "authors", "venue", "link", "note"]
PRIORITIES = {"essential", "recommended", "optional"}
ICONS = {"video", "slides", "colab", "code", "assignment", "book", "benchmark"}

problems = []


def load(name):
    try:
        return yaml.safe_load((DATA / name).read_text(encoding="utf-8"))
    except FileNotFoundError:
        problems.append(f"data/{name}: file not found")
    except yaml.YAMLError as error:
        problems.append(f"data/{name}: YAML mistake\n    {error}")
    return None


def find_urls(node):
    """Yields every value stored under a 'url' or 'link' key."""
    if isinstance(node, dict):
        for key, value in node.items():
            if key in ("url", "link"):
                yield value
            else:
                yield from find_urls(value)
    elif isinstance(node, list):
        for item in node:
            yield from find_urls(item)


def check_icons(name, node):
    if isinstance(node, dict):
        if "icon" in node and node["icon"] not in ICONS:
            problems.append(f"data/{name}: unknown icon: {node['icon']}. Use one of: {', '.join(sorted(ICONS))}")
        for value in node.values():
            check_icons(name, value)
    elif isinstance(node, list):
        for item in node:
            check_icons(name, item)


def check_urls(name, node, shortcuts):
    for url in find_urls(node):
        if not isinstance(url, str):
            problems.append(f"data/{name}: put quotes around a url that starts with a shortcut: {url}")
            continue
        shortcut = re.match(r"\{(\w+)\}", url)
        if shortcut:
            if shortcut.group(1) not in shortcuts:
                problems.append(f"data/{name}: unknown shortcut in {url}")
        elif not url.startswith(("https://", "http://")) and not (ROOT / url.split("#")[0]).is_file():
            problems.append(f"data/{name}: not a full web address or a page of this site: {url}")


def main():
    names = ["site.yml", "topics.yml", "concepts.yml",
             "properties.yml", "debates.yml", "courses.yml", "resources.yml",
             "books-benchmarks.yml"]
    data = {name: load(name) for name in names}
    stages = data["topics.yml"] or []
    paper_files = {f"papers/{stage['papers_file']}": stage for stage in stages}
    data.update({name: load(name) for name in paper_files})
    if problems:
        return report()

    topic_ids = [topic["id"] for stage in stages for topic in stage["topics"]]
    for topic_id in {i for i in topic_ids if topic_ids.count(i) > 1}:
        problems.append(f"data/topics.yml: topic id used twice: {topic_id}")
    before = {}  # topic id -> every topic that must be learned before it
    for stage in stages:
        for topic in stage["topics"]:
            label = f"data/topics.yml: {topic['id']}"
            for need, reason in topic["needs"].items():
                if need not in topic_ids:
                    problems.append(f"{label} needs an unknown topic: {need}")
                elif need not in before:
                    problems.append(f"{label} needs a topic that comes later: {need}")
                elif any(need in before.get(other, ()) for other in topic["needs"]):
                    problems.append(f"{label}: {need} is already covered by another need, so remove it")
                if not reason:
                    problems.append(f"{label}: give a reason for {need}")
            for used, reason in topic.get("uses", {}).items():
                if used not in before:
                    problems.append(f"{label} uses a topic that is unknown or comes later: {used}")
                elif used in topic["needs"] or any(used in before.get(need, ()) for need in topic["needs"]):
                    problems.append(f"{label}: {used} is already covered by needs, so remove it from uses")
                if not reason:
                    problems.append(f"{label}: give a reason for {used}")
            before[topic["id"]] = set(topic["needs"]).union(*(before.get(need, ()) for need in topic["needs"]))

    paper_ids = set()
    for name, stage in paper_files.items():
        own_topics = {topic["id"] for topic in stage["topics"]}
        for paper in data[name]:
            label = f"data/{name}: {paper.get('id', paper.get('name', '?'))}"
            missing = [field for field in PAPER_FIELDS if not paper.get(field)]
            if missing:
                problems.append(f"{label}: missing {', '.join(missing)}")
            if paper.get("id") in paper_ids:
                problems.append(f"{label}: id used twice")
            paper_ids.add(paper.get("id"))
            if paper.get("priority") not in PRIORITIES:
                problems.append(f"{label}: priority must be essential, recommended or optional")
            for item in paper.get("support") or []:
                if not isinstance(item, dict) or not item.get("label") or not item.get("url"):
                    problems.append(f"{label}: each support item needs a label and a url")
            if paper.get("topic") not in own_topics:
                problems.append(f"{label}: topic is not in the stage \"{stage['name']}\": {paper.get('topic')}")

    uses = [("debates.yml", item["question"], item["for"] + item["against"]) for item in data["debates.yml"]]
    for name, place, ids in uses:
        for paper_id in ids:
            if paper_id not in paper_ids:
                problems.append(f"data/{name}: {place}: unknown paper id: {paper_id}")

    for concept in data["concepts.yml"]:
        if concept["topic"] not in topic_ids:
            problems.append(f"data/concepts.yml: {concept['name']}: unknown topic: {concept['topic']}")

    for name in ("concepts.yml", "properties.yml"):
        for item in data[name]:
            for field in ("text", "measures", "example", "why"):
                if str(item.get(field, "")).count("$") % 2:
                    problems.append(f"data/{name}: {item['name']}: {field} has a $ without a partner")
    for item in data["properties.yml"]:
        lines = item["equation"]
        if not isinstance(lines, list) or any(str(line).count("&") != 1 for line in lines):
            problems.append(f"data/properties.yml: {item['name']}: equation must be a list of lines with one & each")

    for group in data["books-benchmarks.yml"]:
        if group.get("icon") not in ("book", "benchmark"):
            problems.append(f"data/books-benchmarks.yml: {group['group']}: icon must be book or benchmark")

    for group in data["resources.yml"]:
        if group.get("section") not in ("videos", "code"):
            problems.append(f"data/resources.yml: {group['group']}: section must be videos or code")

    shortcuts = data["site.yml"]["url_shortcuts"]
    for name, content in data.items():
        check_urls(name, content, shortcuts)
        check_icons(name, content)
    return report(len(paper_ids), len(topic_ids))


def report(papers=0, topics=0):
    if problems:
        print(f"{len(problems)} problem(s) found:\n")
        for problem in problems:
            print(f"- {problem}")
        return 1
    print(f"All good: {papers} papers in {topics} topics.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
