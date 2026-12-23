import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html=readFileSync(new URL('../navi-character-board-lab.html',import.meta.url),'utf8');
const inline=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]);
const script=inline.at(-1);

test('Character and Whiteboard story controls are wired and the page script parses',()=>{
  assert.ok(script);
  assert.doesNotThrow(()=>new Function(script));
  for(const id of ['storySceneName','storySceneDuration','storySceneList','storySceneStatus'])assert.ok(html.includes('id="'+id+'"'));
  for(const fn of ['saveStoryScene','showStoryScene','playStoryScenes','stopStoryPlayback','clearStoryScenes'])assert.ok(script.includes('function '+fn+'('));
});

test('each saved story beat preserves the full cast, background, and whiteboard state',()=>{
  for(const token of [
    "schema:'nava.character.story-scene.v1'",
    'stage:stageSnapshot',
    'scene:state.scene',
    'customBackground',
    'boardVisible:boardInteraction.visible',
    'boardText:state.boardText',
    'characterStage.snapshot()',
    'characterStage.restore(snapshot.stage)',
    'background.src=environment.customBackground',
    "setScenePreset(environment.scene||'studio')"
  ])assert.ok(script.includes(token),'missing story continuity field: '+token);
});

test('story playback restores scenes in order and can be interrupted',()=>{
  assert.ok(script.includes('storyPlaybackIndex=0'));
  assert.ok(script.includes('const index=storyPlaybackIndex++'));
  assert.ok(script.includes('setTimeout(advance,storyScenes[index].duration*1000)'));
  assert.ok(script.includes('clearTimeout(storyPlaybackTimer)'));
  assert.ok(script.includes('storyScenes.splice(0,storyScenes.length)'));
});


test('saving a story scene reads the actor count from the nested stage snapshot',()=>{
  const saveStart=script.indexOf('function saveStoryScene(');
  const saveEnd=script.indexOf('function showStoryScene(',saveStart);
  assert.ok(saveStart>=0&&saveEnd>saveStart,'saveStoryScene must exist');
  const saveBody=script.slice(saveStart,saveEnd);
  assert.ok(saveBody.includes('snapshot.stage.actors.length'),'success status must use the saved stage actors');
  assert.ok(!saveBody.includes('snapshot.actors.length'),'story-scene wrapper has no top-level actors array');
});


test('NAVI automatically creates validated multi-scene plans for the existing cast',()=>{
  for(const id of ['storyPromptInput','generateStoryWithNavi'])assert.ok(html.includes('id="'+id+'"'));
  for(const token of [
    'function generateStoryWithNavi(',
    'function parseNaviStoryPlan(',
    'nava.character.story-plan.v1',
    "characterStage.applyScene({schema:'nava.character.scene.v1'",
    'characterStage.restore(base)',
    'storyScenes.splice(0,storyScenes.length,...generated)',
    "isolatedContext:true,history:[],saveToMemory:false",
    'scene.actors.length!==base.actors.length'
  ])assert.ok(script.includes(token),'missing automatic story contract: '+token);
});


test('NAVI story JSON parser accepts fenced JSON and ignores braces inside strings',()=>{
  const start=script.indexOf('function parseNaviStoryPlan(');
  const end=script.indexOf('async function generateStoryWithNavi(',start);
  assert.ok(start>=0&&end>start,'story parser must exist');
  const parsePlan=new Function(script.slice(start,end)+';return parseNaviStoryPlan;')();
  const plan={schema:'nava.character.story-plan.v1',note:'a {brace} inside a string',scenes:[]};
  const fence=String.fromCharCode(96).repeat(3),newline=String.fromCharCode(10);
  assert.deepEqual(parsePlan(fence+'json'+newline+JSON.stringify(plan)+newline+fence),plan);
  assert.throws(()=>parsePlan('not JSON'));
});


test('Character Lab presents a guided two-step workspace and collapses advanced controls',()=>{
  const actor=html.indexOf('<div class="panel actor-workspace"'),story=html.indexOf('<div class="panel story-workspace"');
  assert.ok(actor>=0&&story>actor,'character setup must precede story creation');
  for(const token of ['<details class="secondary-tools">','<details class="subtools">','<details class="subtools manual-story-tools">','تخته، فرمان و صدا','میانبرها، ظاهر و محیط صحنه','تنظیمات دقیق چهره، پوشش و اندام','افزودن و تنظیم حیوانات','ویرایش دستی و مدیریت صحنه‌ها'])assert.ok(html.includes(token),'missing progressive disclosure section: '+token);
  assert.match(html,/\.app > \.stage\s*\{[^}]*order:\s*-1/,'preview must be presented before controls on small screens');
  assert.ok(html.includes('ساخت داستان'),'primary action should use simple language');
  assert.ok(html.includes('onclick="playStoryScenes()"'),'one-click story playback must remain visible');
  assert.equal((html.match(/<details\b/g)||[]).length,(html.match(/<\/details>/g)||[]).length,'all collapsible groups must be properly closed');
});
