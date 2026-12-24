import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { checkHandoff } from '../scripts/check-release-handoff.mjs';

const sample = {
  ios: [{ en: 'Improved touch controls.', zh: '改进了触控操作。', de: 'Die Touchsteuerung wurde verbessert.' }],
  macos: [
    { en: 'Improved shortcuts.', zh: '优化了快捷键。', de: 'Die Tastenkürzel wurden verbessert.' },
    { en: 'Clearer menus.', zh: '菜单更清晰。', de: 'Die Menüs sind übersichtlicher.' },
  ],
};

function fixture(notes = sample, version = '2.3.4') {
  const build = '123';
  const draft = { schemaVersion: 1, visibility: 'local_only_not_for_publication', version, candidate: { build }, platforms: {} };
  const payload = { version, build, localizations: [] };
  for (const [key, platform] of [['ios', 'IOS'], ['macos', 'MAC_OS']]) {
    const publicCopy = { version, notes: structuredClone(notes[key]) };
    draft.platforms[key] = { releasedAt: null, publicCopy };
    for (const [language, locale] of Object.entries({ en: 'en-US', zh: 'zh-Hans', de: 'de-DE' })) {
      const whatsNew = notes[key].map(note => note[language]).join('\n\n');
      payload.localizations.push({ platform, locale, whatsNew });
    }
  }
  return { draft, payload, readback: structuredClone(payload) };
}

test('preparation and verification match six localizations by identity and accept equivalent line endings', () => {
  const { draft, payload, readback } = fixture();
  readback.localizations.reverse();
  for (const row of readback.localizations) row.whatsNew = row.whatsNew.replaceAll('\n', '\r\n');
  for (const [stage, result] of [['prepare', checkHandoff(draft, payload)], ['verify', checkHandoff(draft, payload, readback)]]) {
    assert.equal(result.stage, stage);
    assert.equal(result.version, draft.version);
    for (const row of payload.localizations) assert.ok(!JSON.stringify(result).includes(row.whatsNew.split('\n')[0]));
  }
});

test('a German paraphrase in the draft, outgoing copy or readback fails without disclosing the text', () => {
  const paraphrase = 'Die Menüs sind jetzt klarer.';
  for (const source of ['draft', 'payload', 'readback']) {
    const input = fixture();
    if (source === 'draft') input.draft.platforms.macos.publicCopy.notes[1].de = paraphrase;
    else input[source].localizations.at(-1).whatsNew = [sample.macos[0].de, paraphrase].join('\n\n');
    assert.throws(() => checkHandoff(input.draft, input.payload, source === 'readback' ? input.readback : undefined), error => {
      for (const text of [paraphrase, sample.macos[1].de]) assert.ok(!String(error).includes(text));
      return true;
    });
  }
});

test('both snapshots require the candidate version, build and one entry per platform and language', () => {
  for (const change of [
    data => { data.version = '2.3.5'; },
    data => { data.build = '124'; },
    data => { data.unrelated = 'private'; },
    data => { data.localizations[0].other = 'private'; },
    data => { data.localizations[0].platform = ['IOS']; },
    data => { data.localizations[0].locale = ['en-US']; },
    data => { data.localizations.pop(); },
    data => { data.localizations.push(data.localizations[0]); },
    data => { data.localizations[0].locale = 'de-DE'; },
    data => { data.localizations[0].platform = 'MAC_OS'; },
    data => { data.localizations[0].whatsNew = data.localizations[3].whatsNew; },
  ]) {
    const { draft, payload, readback } = fixture();
    change(readback);
    assert.throws(() => checkHandoff(draft, readback));
    assert.throws(() => checkHandoff(draft, payload, readback));
  }
});

test('a stale or dated draft cannot pass and a saved whitespace edit is detected before trimming', () => {
  const { draft, payload, readback } = fixture();
  readback.localizations[0].whatsNew += ' ';
  assert.throws(() => checkHandoff(draft, payload, readback), /readback differs/);
  draft.platforms.ios.releasedAt = '2026-12-01T00:00:00Z';
  assert.throws(() => checkHandoff(draft, payload), /undated/);
  draft.platforms.ios.releasedAt = null;
  draft.platforms.macos.publicCopy.version = '2.3.3';
  assert.throws(() => checkHandoff(draft, payload), /version/);
});

test('matching private drafts and store text still require editorial review', () => {
  for (const text of ['Öffne das Abonnement im Menü.', 'Jetzt kostenlos testen.']) {
    const notes = structuredClone(sample);
    notes.macos[1].de = text;
    const { draft, payload, readback } = fixture(notes);
    assert.throws(() => checkHandoff(draft, payload));
    assert.throws(() => checkHandoff(draft, payload, readback));
  }
});

test('the published 1.5.1 notes pass with the reviewed macOS German paragraph', async () => {
  const { platforms } = JSON.parse(await readFile(new URL('../content/releases.json', import.meta.url), 'utf8'));
  const notes = Object.fromEntries(['ios', 'macos'].map(key => [key, platforms[key].find(item => item.version === '1.5.1').notes]));
  const { draft, payload, readback } = fixture(notes, '1.5.1');
  assert.equal(checkHandoff(draft, payload, readback).stage, 'verify');
});
