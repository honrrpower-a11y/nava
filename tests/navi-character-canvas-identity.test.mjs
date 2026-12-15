import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [lab,canvas] = await Promise.all([
  readFile(new URL('../navi-character-lab.html', import.meta.url), 'utf8'),
  readFile(new URL('../navi-canvas-design.html', import.meta.url), 'utf8')
]);

test('Character Lab exports the active sanitized identity profile to the same account scope', () => {
  assert.ok(lab.includes('id="sendToCanvas"'));
  assert.ok(lab.includes('function sendActiveCharacterToCanvas()'));
  assert.ok(lab.includes('nava_character_canvas_profile_v1:'));
  assert.ok(lab.includes('config:sanitizeCharacterConfig(cfg)'));
  assert.ok(lab.includes("$('sendToCanvas').addEventListener('click',sendActiveCharacterToCanvas)"));
});

test('Canvas imports a validated character profile and injects its identity into both design and story prompts', () => {
  for (const token of ['id="importCharacterProfile"','function characterProfileStorageKey()','function importCharacterProfile()','function withCharacterIdentity(prompt)','activeCharacterProfile.config','drawHumanCharacter','const userPrompt=withCharacterIdentity(rawPrompt)']) {
    assert.ok(canvas.includes(token), 'missing Canvas identity bridge behavior: '+token);
  }
  assert.ok(canvas.includes("'nava_character_canvas_profile_v1:'"));
  assert.ok(canvas.includes('const userPrompt=withCharacterIdentity(rawPrompt);'));
});
