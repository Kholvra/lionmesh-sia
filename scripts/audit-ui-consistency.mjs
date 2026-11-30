#!/usr/bin/env node
// Read-only UI consistency scan for consumers. No dependencies, no writes.
// Usage: node scripts/audit-ui-consistency.mjs

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = "src";
const SKIP_DIRS = new Set(["node_modules", ".next"]);

const SPACING_UTILITIES = new Set([
  "p", "px", "py", "pt", "pr", "pb", "pl",
  "m", "mx", "my", "mt", "mr", "mb", "ml",
  "gap", "gap-x", "gap-y", "space-x", "space-y",
  "w", "h", "min-w", "max-w", "min-h", "max-h", "size",
  "text", "leading", "tracking", "rounded",
  "border", "border-t", "border-b", "ring", "shadow",
  "top", "right", "bottom", "left", "inset", "start", "end",
]);

const SCALE_UTILITY_RE =
  /(?:^|\s)(?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|w|h|min-w|max-w|min-h|max-h|size|text|leading|rounded|top|right|bottom|left|inset)-(\d+(?:\.\d+)?)(?=\s|$)/g;

const CSS_PROPERTY_RE =
  /([a-z-]+)\s*:\s*([^;]*?)(-?\d+(?:\.\d+)?)px/g;

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) out.push(...walk(full));
    } else if (entry.isFile() && /\.(tsx|css)$/.test(entry.name)) {
      out.push(full.replaceAll("\\", "/"));
    }
  }
  return out;
}

function isExcluded(file) {
  if (file.startsWith("src/components/ui/")) return true;
  if (file === "src/app/globals.css") return true;
  if (/(^|\/)\(auth\)(\/|$)/i.test(file)) return true;
  if (/(^|\/)auth(\/|$)/i.test(file)) return true;
  if (/auth-|sign-out/i.test(path.basename(file))) return true;
  if (/middleware|proxy/i.test(path.basename(file))) return true;
  return false;
}

function readTokens() {
  const source = readFileSync("src/app/globals.css", "utf8");
  const names = new Set();
  const px = new Set();
  for (const match of source.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    names.add(match[1]);
    const value = match[2].trim();
    if (/^-?\d+(?:\.\d+)?px$/.test(value)) px.add(Number.parseFloat(value));
  }
  return { names, px };
}

function classifyValue(value, tokens) {
  const varMatch = value.match(/var\(--([\w-]+)\)/);
  if (varMatch) {
    return { kind: tokens.names.has(varMatch[1]) ? "token-var" : "unknown-var", value };
  }
  if (/^#/.test(value)) return { kind: "hex", value };
  if (/^-?\d+(?:\.\d+)?px$/.test(value)) {
    const number = Number.parseFloat(value);
    return {
      kind: tokens.px.has(number) ? "literal-token" : "literal-offtoken",
      value,
    };
  }
  if (/calc\(/.test(value) && /-?\d+(?:\.\d+)?px/.test(value)) {
    return { kind: "calc-literal", value };
  }
  return null;
}

function analyseTsx(file, tokens, findings) {
  const source = readFileSync(file, "utf8");
  const lines = source.split("\n");
  const imports = new Set();
  for (const match of source.matchAll(/from\s+"(@\/components\/ui\/[^"]+)"/g)) {
    imports.add(match[1]);
  }

  lines.forEach((line, index) => {
    const lineNo = index + 1;
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) return;

    for (const match of line.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      findings.push({ file, line: lineNo, kind: "hex", value: match[0], text: trimmed.slice(0, 160) });
    }

    for (const match of line.matchAll(/([a-z][a-z0-9-]*)(?:\[([^\]]+)\])/g)) {
      const utility = match[1].split(":").pop();
      if (!SPACING_UTILITIES.has(utility)) continue;
      const classified = classifyValue(match[2], tokens);
      if (!classified) continue;
      findings.push({
        file,
        line: lineNo,
        kind: classified.kind,
        value: `${utility}:${classified.value}`,
        text: trimmed.slice(0, 160),
      });
    }

    for (const match of line.matchAll(SCALE_UTILITY_RE)) {
      findings.push({
        file,
        line: lineNo,
        kind: "tailwind-scale",
        value: match[0].trim(),
        text: trimmed.slice(0, 160),
      });
    }

    for (const match of line.matchAll(/<(button|input|select|textarea|table)\b[^>]*>/g)) {
      if (match[1] === "input" && /type=["']hidden["']/.test(match[0])) continue;
      const needed = { button: "/button", input: "/input", select: "/select", textarea: "textarea", table: "/table" }[match[1]];
      const hasKit = [...imports].some((item) => item.includes(needed));
      findings.push({
        file,
        line: lineNo,
        kind: hasKit ? "native-control" : "native-control-no-kit",
        value: `<${match[1]}>`,
        text: trimmed.slice(0, 160),
      });
    }

    for (const match of line.matchAll(/\b(variant|size)="([^"]+)"/g)) {
      findings.push({
        file,
        line: lineNo,
        kind: "prop",
        value: `${match[1]}="${match[2]}"`,
        text: trimmed.slice(0, 160),
      });
    }
  });
}

function analyseCss(file, tokens, findings) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    const lineNo = index + 1;
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("/*") || trimmed.startsWith("*")) return;

    for (const match of line.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      findings.push({ file, line: lineNo, kind: "hex", value: match[0], text: trimmed.slice(0, 160) });
    }

    for (const match of line.matchAll(CSS_PROPERTY_RE)) {
      const property = match[1];
      const prefix = match[2];
      const number = Number.parseFloat(match[3]);
      if (/var\(--/.test(prefix)) continue;
      if (!/^(padding|margin|gap|row-gap|column-gap|width|height|min-width|max-width|min-height|max-height|font-size|line-height|border-radius|top|right|bottom|left|inset)/.test(property)) continue;
      findings.push({
        file,
        line: lineNo,
        kind: tokens.px.has(number) ? "literal-token" : "literal-offtoken",
        value: `${property}:${match[3]}px`,
        text: trimmed.slice(0, 160),
      });
    }
  });
}

function countBy(items, key) {
  const counts = new Map();
  for (const item of items) counts.set(item[key], (counts.get(item[key]) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
}

function topTable(items, limit = 25) {
  return countBy(items, "value").slice(0, limit).map(([value, count]) => `| \`${value}\` | ${count} |`).join("\n");
}

const tokens = readTokens();
const files = walk(ROOT).filter((file) => !isExcluded(file));
const findings = [];

for (const file of files) {
  if (file.endsWith(".tsx")) analyseTsx(file, tokens, findings);
  else analyseCss(file, tokens, findings);
}

const byFile = new Map();
for (const finding of findings) {
  if (!byFile.has(finding.file)) byFile.set(finding.file, []);
  byFile.get(finding.file).push(finding);
}

const defectKinds = new Set(["hex", "literal-offtoken", "calc-literal", "unknown-var", "native-control-no-kit"]);
const defects = findings.filter((finding) => defectKinds.has(finding.kind));

console.log("# UI consistency scan (read-only)\n");
console.log(`Scanned ${files.length} consumer files, excluded src/components/ui/**, auth/**, auth-* and sign-out-*.\n`);
console.log(`Findings: ${findings.length} total, ${defects.length} hard defects.\n`);

console.log("## Kinds\n");
console.log("| Kind | Count |");
console.log("|---|---:|");
for (const [kind, count] of countBy(findings, "kind")) console.log(`| ${kind} | ${count} |`);

console.log("\n## Hard defects by file\n");
console.log("| File | Hex | Off-token px | calc-literal | Unknown var | Native control w/o kit |");
console.log("|---|---:|---:|---:|---:|---:|");
for (const [file, items] of [...byFile.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const count = (kind) => items.filter((item) => item.kind === kind).length;
  const hex = count("hex");
  const off = count("literal-offtoken");
  const calc = count("calc-literal");
  const unknown = count("unknown-var");
  const native = count("native-control-no-kit");
  if (hex + off + calc + unknown + native === 0) continue;
  console.log(`| ${file} | ${hex} | ${off} | ${calc} | ${unknown} | ${native} |`);
}

console.log("\n## Most frequent off-token values\n");
console.log("| Value | Count |");
console.log("|---|---:|");
console.log(topTable(findings.filter((item) => item.kind === "literal-offtoken")));

console.log("\n## Most frequent raw colors\n");
console.log("| Value | Count |");
console.log("|---|---:|");
console.log(topTable(findings.filter((item) => item.kind === "hex")));

console.log("\n## Native controls\n");
console.log("| Value | Count |");
console.log("|---|---:|");
console.log(topTable(findings.filter((item) => item.kind.startsWith("native-control"))));

console.log("\n## Native controls by area\n");
console.log("| Area | Count |");
console.log("|---|---:|");
{
  const counts = new Map();
  for (const finding of findings.filter((item) => item.kind.startsWith("native-control"))) {
    const parts = finding.file.split("/");
    const area = parts[1] === "modules" ? `modules/${parts[2]}` : parts[1];
    counts.set(area, (counts.get(area) ?? 0) + 1);
  }
  for (const [area, count] of [...counts.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`| ${area} | ${count} |`);
  }
}

console.log("\n## Most frequent Tailwind scale utilities\n");
console.log("| Value | Count |");
console.log("|---|---:|");
console.log(topTable(findings.filter((item) => item.kind === "tailwind-scale"), 30));

console.log("\n## Variant and size props\n");
console.log("| Value | Count |");
console.log("|---|---:|");
console.log(topTable(findings.filter((item) => item.kind === "prop"), 40));

console.log("\n## Detail — hard defects\n");
for (const finding of defects) {
  console.log(`${finding.file}:${finding.line} [${finding.kind}] ${finding.value} — ${finding.text}`);
}

console.log("\n## Detail — native controls with kit present\n");
for (const finding of findings.filter((item) => item.kind === "native-control")) {
  console.log(`${finding.file}:${finding.line} ${finding.value} — ${finding.text}`);
}

console.log("\n## Detail — literal values equal to a token\n");
for (const finding of findings.filter((item) => item.kind === "literal-token")) {
  console.log(`${finding.file}:${finding.line} ${finding.value} — ${finding.text}`);
}

console.log("\n## Detail — variant and size props\n");
for (const finding of findings.filter((item) => item.kind === "prop")) {
  console.log(`${finding.file}:${finding.line} ${finding.value} — ${finding.text}`);
}
