import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { splitNotes, validateLocalizedNotes } from './sync-app-store.mjs';

const platforms = { IOS: 'ios', MAC_OS: 'macos' };
const locales = { 'en-US': 'en', 'zh-Hans': 'zh', 'de-DE': 'de' };
const normalizeLineEndings = text => text.replaceAll('\r\n', '\n');

// These are projections of the outgoing localization requests and fresh API reads.
// Neither record is a source of release dates, publication state or permission.
function storeTexts(snapshot, version, build, source) {
  assert.ok(snapshot && snapshot.version === version && snapshot.build === build, `${source}: version or build mismatch`);
  assert.ok(Array.isArray(snapshot.localizations) && Object.keys(snapshot).length === 3,
    `${source}: expected only version, build and localizations`);
  const texts = { ios: {}, macos: {} };
  for (const row of snapshot.localizations) {
    assert.ok(typeof row?.platform === 'string' && Object.hasOwn(platforms, row.platform)
      && typeof row.locale === 'string' && Object.hasOwn(locales, row.locale),
      `${source}: unexpected platform or locale`);
    const platform = platforms[row.platform];
    const language = locales[row.locale];
    const label = `${source} ${platform} ${language}`;
    assert.ok(!Object.hasOwn(texts[platform], language), `${label}: duplicate localization`);
    assert.ok(Object.keys(row).length === 3 && typeof row.whatsNew === 'string' && splitNotes(row.whatsNew).length,
      `${label}: expected only platform, locale and nonempty whatsNew`);
    texts[platform][language] = normalizeLineEndings(row.whatsNew);
  }
  for (const platform of Object.values(platforms)) {
    for (const language of Object.values(locales)) {
      assert.ok(Object.hasOwn(texts[platform], language), `${source} ${platform} ${language}: missing localization`);
    }
  }
  return texts;
}

export function checkHandoff(draft, payload, readback) {
  assert.ok(draft?.schemaVersion === 1 && draft.visibility === 'local_only_not_for_publication', 'expected a private website draft');
  const { version } = draft;
  const build = draft.candidate?.build;
  assert.ok(typeof build === 'string' && /^[1-9]\d*$/.test(build), 'missing draft build');
  const intended = storeTexts(payload, version, build, 'payload');
  const verify = readback !== undefined;
  const actual = verify ? storeTexts(readback, version, build, 'readback') : intended;
  const counts = {};
  for (const platform of Object.values(platforms)) {
    const entry = draft.platforms?.[platform];
    const copy = entry?.publicCopy;
    assert.ok(entry?.releasedAt === null && copy?.version === version && Array.isArray(copy.notes),
      `${platform}: expected undated draft for this version`);
    const texts = {};
    for (const language of Object.values(locales)) {
      const label = `${platform} ${language}`;
      const text = actual[platform][language];
      assert.ok(text === intended[platform][language], `${label}: readback differs from payload`);
      // Mirror parseStore only after comparing the complete saved values.
      texts[language] = text.trim();
      const lines = splitNotes(texts[language]);
      assert.ok(lines.length === copy.notes.length, `${label}: website note count differs`);
      lines.forEach((line, index) => {
        // Never include private text in assertion output, even on failure.
        assert.ok(line === copy.notes[index]?.[language], `${label}: website draft differs at note ${index + 1}`);
      });
    }
    // Compute any review fingerprint from the actual store text, never a translation.
    counts[platform] = validateLocalizedNotes(version, platform, texts).length;
  }
  return { stage: verify ? 'verify' : 'prepare', version, counts };
}

async function main([stage, ...paths]) {
  assert.ok((stage === 'prepare' && paths.length === 2) || (stage === 'verify' && paths.length === 3),
    'Usage: prepare DRAFT PAYLOAD | verify DRAFT PAYLOAD READBACK');
  const files = await Promise.all(paths.map(async (path) => {
    const file = await stat(path);
    assert.ok(file.isFile() && file.size < 1024 * 1024, 'expected a small JSON file');
    return `${file.dev}:${file.ino}`;
  }));
  assert.ok(new Set(files).size === files.length, 'expected independent files for draft, payload and readback');
  const inputs = await Promise.all(paths.map(async path => JSON.parse(await readFile(path, 'utf8'))));
  console.log(JSON.stringify(checkHandoff(...inputs)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    // JSON parser and filesystem errors can include private fragments or paths.
    console.error(error instanceof SyntaxError || (error.code && error.code !== 'ERR_ASSERTION')
      ? 'Cannot read release handoff JSON' : error.message);
    process.exitCode = 1;
  });
}
