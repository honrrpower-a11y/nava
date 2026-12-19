import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const stage = readFileSync(new URL('../navi-character-stage.js', import.meta.url), 'utf8');

test('profile-facing female characters render a complete front crown over the forehead', () => {
  assert.ok(stage.includes('function drawFemaleProfileCrown(a,x,y,r,dir)'));
  assert.ok(stage.includes("if(profile&&a.gender==='female'&&a.hairStyle!=='bald')drawFemaleProfileCrown(a,x,headY,head,dir)"));
  const renderer = stage.indexOf("const femaleProfile=profile&&a.gender==='female'");
  const face = stage.indexOf('ctx.fill();ctx.stroke();', renderer);
  const crown = stage.indexOf('drawFemaleProfileCrown(a,x,headY,head,dir)', face);
  const eyes = stage.indexOf('const eyeY=headY-3', crown);
  assert.ok(face >= 0 && crown > face && eyes > crown, 'crown must be painted after the face and before facial details');
  assert.ok(stage.includes('A narrow swept fringe makes the hairline deliberate without covering the eye.'));
});

test('female profile eyebrows stay softly arched even when the scene mood is serious', () => {
  assert.ok(stage.includes("a.gender==='female'?(a.browStyle==='thin'?1.2:1.55)"));
  assert.ok(stage.includes("if(a.gender==='female'&&a.browStyle==='arched')"));
});

test('female profile rendering uses a softer side-face silhouette and facial features', () => {
  assert.ok(stage.includes('function drawFemaleProfileFacePath(x,y,r,dir)'));
  assert.ok(stage.includes("ctx.strokeStyle=femaleProfile?'rgba(92,65,57,.58)':'#30343b'"));
  assert.ok(stage.includes("ctx.lineWidth=femaleProfile?1.05:1.6"));
  assert.ok(stage.includes("ctx.strokeStyle='#a65f62'"));
  assert.ok(stage.includes("if(femaleProfile){ctx.fillStyle='rgba(211,132,126,.13)'"));
  assert.ok(stage.includes("ctx.lineWidth=femaleProfile?1.0:"));
  assert.ok(stage.includes("ctx.ellipse(ex,eyeY,rx,ry,0,0,Math.PI*2)"), 'non-female profile eyes remain fully drawn and open');
});
