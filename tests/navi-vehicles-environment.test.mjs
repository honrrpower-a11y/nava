import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const read=name=>readFileSync(new URL(name,root),'utf8');
const parts=[0,1,2,3,4].map(i=>read(`experiments/vehicles-src/part${i}.txt`));
const page=read('navi-vehicles-complete.html');
const joined=parts.join('');

test('standalone four-vehicle page is assembled from the maintained experiment sources',()=>{
  assert.equal(page,joined,'published experiment page must exactly match the five source fragments');
});

test('NAVI can select only the supported scene environments through a validated JSON field',()=>{
  const controller=parts[0];
  assert.ok(controller.includes('"environment"'),'environment must be an allowed NAVI plan field');
  assert.ok(controller.includes('environment:value.environment??current.environment'),'partial NAVI updates must preserve the current environment');
  assert.ok(controller.includes('["road","city","village","alley","forest","farm"]'),'environment values must be allowlisted');
  assert.ok(controller.includes('اگر کاربر شهر، روستا، کوچه، جنگل یا مزرعه خواست'),'NAVI prompt must map natural-language environment requests');
});

test('all five requested environments have dedicated layered Canvas drawing',()=>{
  const renderer=parts[1];
  for(const name of ['city','village','alley','forest','farm'])assert.ok(renderer.includes(`kind==='${name}'`),`missing ${name} environment renderer`);
  assert.ok(renderer.includes('function drawEnvironmentBackdrop'));
  assert.ok(parts[2].includes("drawEnvironmentBackdrop(x,y,w,h,scroll,state.environment)"));
  assert.ok(parts[4].includes('!\'road\',\'city\',\'village\',\'alley\',\'forest\',\'farm\'')||parts[4].includes("!['road','city','village','alley','forest','farm'].includes(p.environment)"));
});

test('both standalone page scripts parse without executing browser actions',()=>{
  const scripts=[...page.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)].map(match=>match[1]);
  assert.equal(scripts.length,2);
  for(const script of scripts)new vm.Script(script);
});
