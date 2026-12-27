const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync(require.resolve('../navi-canvas-design.html'), 'utf8');
const helpers = html.slice(html.indexOf('function normalizeAnimalText'),html.indexOf('function makeInstruction'));
global.window={};
require('../navi-character-stage.js');
const {enlargeAnimalBoxes,reconcileAnimalAppearance,reconcileHumanIdentity,humanIdentityHints,humanPoseFromText,reconcileHumanPoses,humanRenderSpecs,requestedAnimalCounts,reconcileAnimalPlan,animalRenderSpecs,planForModelRendering,validateCharacterRendererUsage} = new Function(helpers+';return {enlargeAnimalBoxes,reconcileAnimalAppearance,reconcileHumanIdentity,humanIdentityHints,humanPoseFromText,reconcileHumanPoses,humanRenderSpecs,requestedAnimalCounts,reconcileAnimalPlan,animalRenderSpecs,planForModelRendering,validateCharacterRendererUsage};')();
const entity=(id,name,kind='animal',x=0)=>({id,name,kind,position:{x,y:200,width:200,height:200},depth:'front'});
const background={...entity('bg','garden','environment'),visualDescription:'A park where a dog, a cat and people could play'};
const human=entity('human','woman','person',700);
const makePlan=(...animals)=>({entities:[background,human,...animals],relations:[{subject:'human',object:'bg',relation:'inside'},...animals.map(e=>({subject:e.id,object:'bg',relation:'inside'}))]});
const dogs=[entity('d1','dog','animal',0),entity('d2','سگ','animal',250),entity('d3','dogs','animal',500)];
const species=plan=>animalRenderSpecs(plan).map(e=>e.species);
test('Persian and English explicit counts, including plural forms, do not capture unrelated numbers',()=>{
  for(const prompt of ['دو سگ','۲ قلاده سگ','٢ تا سگ','two brown dogs','2 dogs','دو سگ و چهار پا']){
    const plan=reconcileAnimalPlan(makePlan(...dogs),prompt);
    assert.deepEqual(species(plan),['dog','dog'],prompt);
    assert.ok(plan.entities.some(e=>e.id==='human'));
    assert.ok(!plan.relations.some(r=>r.subject==='d3'));
  }
  for(const prompt of ['یک سگ با چهار پا','سگ در حال دویدن','a dog with four legs','a dog in a 1000 pixel image']){
    assert.deepEqual(species(reconcileAnimalPlan(makePlan(...dogs),prompt)),['dog'],prompt);
  }
  assert.equal(requestedAnimalCounts('۱۰ سگ').get('dog').count,10);
  assert.equal(requestedAnimalCounts('dogs in a park').get('dog').count,null);
  assert.deepEqual(species(reconcileAnimalPlan(makePlan(...dogs),'dogs in a park')),['dog','dog','dog']);
});
test('mixed species retain independent counts; extra species are removed, missing species retry analysis',()=>{
  const plan=makePlan(...dogs,entity('c1','گربه','animal',750),entity('w1','wolf'));
  const corrected=reconcileAnimalPlan(plan,'دو سگ و یک گربه');
  assert.deepEqual(species(corrected),['dog','dog','cat']);
  assert.deepEqual(species(plan),['dog','dog','dog','cat','wolf']);
  assert.throws(()=>reconcileAnimalPlan(makePlan(dogs[0]),'two dogs'),/2 موجودیت/);
  assert.throws(()=>reconcileAnimalPlan(makePlan(dogs[0]),'یک گربه'),/cat/);
});
test('ordinary scenes and words containing animal names do not create animals',()=>{
  for(const prompt of ['منظره یک شهر','شمارش اعداد و شیر آب','a woman in a garden']){
    assert.equal(requestedAnimalCounts(prompt).size,0);
    assert.deepEqual(species(reconcileAnimalPlan(makePlan(),prompt)),[]);
  }
  assert.deepEqual(planForModelRendering(makePlan()).entities.map(e=>e.id),['bg']);
});
test('species-specific semantic specs retain geometry and unsupported animals cannot silently turn into dogs',()=>{
  const plan=makePlan(entity('s','مار','animal',0),entity('t','لاک‌پشت','animal',250),entity('e','eagle','animal',500));
  assert.deepEqual(species(plan),['snake','turtle','eagle']);
  assert.deepEqual(animalRenderSpecs(plan)[0].box,plan.entities[2].position);
  assert.throws(()=>animalRenderSpecs(makePlan(entity('x','tiger'))),/پشتیبانی نمی‌شود/);
  assert.deepEqual(planForModelRendering(plan).entities.map(e=>e.id),['bg']);
  assert.equal(planForModelRendering(plan).rendererAnchors.length,4);
  assert.equal(plan.entities.length,5);
});
test('humans and animals are both reserved to the dedicated engines, not model code',()=>{
  const plan=makePlan(dogs[0]);
  assert.equal(validateCharacterRendererUsage('ctx.fillRect(0,0,100,100)',plan).human,true);
  assert.throws(()=>validateCharacterRendererUsage('drawHumanCharacter(ctx,{})',plan),/موتور Character/);
  assert.throws(()=>validateCharacterRendererUsage('drawHumanFigure(ctx,{})',plan),/موتور Character/);
  assert.throws(()=>validateCharacterRendererUsage('drawAnimalFigure(ctx,{})',plan),/حیوان‌ها/);
  assert.deepEqual(planForModelRendering(plan).rendererAnchors.map(e=>e.id),['human','d1']);
});
test('humans use shared stage presets and validated distinct per-actor appearance, not background description',()=>{
  const runner={...entity('runner','دونده','person',450),character:{preset:'athlete',pose:'run',profile:'left',shirtColor:'#123456',height:1.08}};
  const doctor={...entity('doctor','پزشک','doctor',200),character:{profile:'front',eyeStyle:'narrow'}};
  const statue=entity('statue','human statue','object',0);
  const plan=makePlan(runner,doctor,statue,dogs[0]);
  const specs=humanRenderSpecs(plan);
  assert.deepEqual(specs.map(e=>e.id),['human','runner','doctor']);
  const [woman,athlete,physician]=specs.map(e=>e.actor);
  assert.equal(woman.hairStyle,'long');
  assert.equal(athlete.pose,'run');
  assert.equal(athlete.shirtColor,'#123456');
  assert.equal(athlete.profile,'left');
  assert.equal(physician.stethoscope,true);
  assert.deepEqual(planForModelRendering(plan).entities.map(e=>e.id),['bg','statue']);
  assert.deepEqual(humanRenderSpecs({entities:[background,statue,dogs[0]]}),[]);
  const locked=humanRenderSpecs(plan,window.NavaStageHumanPresets,{name:'woman',config:{hair:'\#123456',shirt:'\#ff0000',hairStyle:'curly'}})[0].actor;
  assert.equal(locked.hairColor,'#123456');
  assert.equal(locked.shirtColor,'#ff0000');
  assert.equal(locked.hairStyle,'curly');
});
test('animal renderer is loaded before sandbox; still analysis receives raw user prompt and overlay uses only overlay entities',()=>{
  const animal=html.indexOf('<script src="canvas-animal-figure.js"></script>');
  const sandbox=html.search(/<script src="canvas-code-sandbox\\.js(?:\\?[^"]*)?"><\\/script>/);
  assert.ok(animal>=0 && sandbox>animal);
  assert.match(html,/requestNaviAnalysis\(prompt,session,correction,rawPrompt\)/);
  assert.match(html,/animalEntities:animalRenderSpecs\(plan\)/);
  assert.match(html,/animalEntities:animalRenderSpecs\(atlasPlan\)/);
});

test('Persian and English posture aliases do not silently become standing',()=>{
 for(const [pose,phrases] of Object.entries({
  sit:['نشسته','انسان نشسته روی زمین','نشستن','sitting','seated'],
  lie:['دراز کشیده','درازکشیده','لم داده','lying down','reclining'],
  sleep:['خوابیده','در حال خواب','می خوابد','asleep','sleeping','lying down asleep']
 }))for(const phrase of phrases)assert.equal(humanPoseFromText(phrase),pose,phrase);
 for(const phrase of ['bedroom','خوابگاه','standing and sitting'])assert.equal(humanPoseFromText(phrase),null,phrase);
});
test('single-human rest action corrects stale standing model output; lying box fits horizontally',()=>{
 const original={entities:[background,{...human,position:{x:350,y:180,width:220,height:620},character:{pose:'stand'}}],relations:[],action:{actor:'human',verb:'stand'}};
 for(const [prompt,pose] of [['مرد دراز کشیده','lie'],['مرد خوابیده','sleep'],['مرد نشسته روی زمین','sit']]){
  const fixed=reconcileHumanPoses(original,prompt);
  const spec=humanRenderSpecs(fixed)[0];
  assert.equal(spec.actor.pose,pose);
  assert.equal(original.entities[1].character.pose,'stand');
  if(pose==='sit')assert.equal(spec.actor.seat,'ground');
  else{assert.ok(spec.box.width>=spec.box.height*1.5);assert.equal(spec.box.y+spec.box.height,800);}
  if(pose==='sleep')assert.equal(spec.actor.eyeStyle,'closed');
 }
 const named={...original,action:{actor:'human',verb:'seated'},entities:[background,{...original.entities[1],visualDescription:'person sitting on a chair'}]};
 assert.equal(humanRenderSpecs(named)[0].actor.pose,'sit');
 assert.equal(humanRenderSpecs(named)[0].actor.seat,'chair');
});
test('multiple people retain their own postures and no animal posture is changed',()=>{
 const seated={...human,id:'sit',character:{pose:'sitting',seat:'chair'}};
 const sleeping={...human,id:'sleep',character:{pose:'sleeping'}};
 const dog={...dogs[0],pose:'stand'};
 const plan={entities:[background,seated,sleeping,dog],relations:[]};
 const fixed=reconcileHumanPoses(plan,'یک نفر خوابیده و فرد دیگر نشسته است');
 const specs=humanRenderSpecs(fixed);
 assert.deepEqual(specs.map(e=>e.actor.pose),['sit','sleep']);
 assert.equal(specs[0].actor.seat,'chair');
 assert.equal(fixed.entities[3],dog);
});

const tiny=(id,species,x=450,y=640,depth='front')=>({id,name:species,kind:'animal',species,visualDescription:species,depth,position:{x,y,width:75,height:65}});
const sizePlan=(...actors)=>({subject:actors[0].name,action:{actor:actors[0].id,verb:'stand'},entities:[background,...actors],relations:actors.map(e=>({subject:e.id,object:'bg',relation:'inside'}))});
const span=e=>Math.max(e.position.width,e.position.height);
const intersection=(a,b)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
test('main animal grows from a miniature box to a readable close-up while retaining its foot anchor',()=>{
 for(const species of ['dog','horse','cat','snake','turtle','eagle','bird','rabbit','lion','bear','fox','wolf','sheep','chicken']){
  const original=sizePlan(tiny('animal',species));
  const result=enlargeAnimalBoxes(original,species);
  const animal=result.entities[1],p=animal.position;
  assert.ok(span(animal)>=625,species+': '+JSON.stringify(p));
  assert.equal(original.entities[1].position.width,75);
  assert.ok(p.x>=0&&p.y>=0&&p.x+p.width<=1000&&p.y+p.height<=1000,species);
  if(!['bird','eagle'].includes(species)&&p.height<=670)assert.equal(p.y+p.height,705,species);
  assert.equal(planForModelRendering(result).rendererAnchors[0].position.width,p.width);
 }
 const snake={...tiny('s','snake'),position:{x:470,y:300,width:60,height:400}};
 const fixed=enlargeAnimalBoxes(sizePlan(snake),'یک مار').entities[1].position;
 assert.ok(fixed.width>=625&&fixed.width/fixed.height>3);
});
test('two miniature animals become individually visible without overlapping; human size is preserved',()=>{
 const original=sizePlan(tiny('left','dog',195,660),tiny('right','dog',740,660));
 const fixed=enlargeAnimalBoxes(original,'دو سگ');
 assert.ok(fixed.entities.slice(1).every(e=>span(e)>=410));
 assert.equal(intersection(fixed.entities[1].position,fixed.entities[2].position),0);
 const person={...human,position:{x:60,y:120,width:270,height:680}};
 const mixed=sizePlan(person,tiny('dog','dog',750,680));
 const sized=enlargeAnimalBoxes(mixed,'یک زن کنار سگ');
 assert.equal(sized.entities[1],person);
 assert.ok(span(sized.entities[2])>=390 && span(sized.entities[2])<span(person));
 assert.equal(intersection(sized.entities[1].position,sized.entities[2].position),0);
});
test('distant, held and contained animals retain intentional sizes and already-large animals are not enlarged',()=>{
 const bird=tiny('bird','bird');
 const far=sizePlan({...bird,depth:'back'});
 assert.deepEqual(enlargeAnimalBoxes(far,'پرنده در نمای دور'),far);
 const distant=sizePlan({...bird,visualDescription:'a distant bird in the distance'});
 assert.ok(span(enlargeAnimalBoxes(distant,'یک پرنده').entities[1])>=750);
 const held=sizePlan(human,bird);
 held.relations.push({subject:'human',object:'bird',relation:'held in hand'});
 assert.deepEqual(enlargeAnimalBoxes(held,'زن با پرنده در دست'),held);
 const large={...tiny('dog','dog'),position:{x:120,y:200,width:760,height:520}};
 assert.deepEqual(enlargeAnimalBoxes(sizePlan(large),'یک سگ'),sizePlan(large));
 assert.equal(enlargeAnimalBoxes({entities:[background,human]},'زن در باغ').entities[1],human);
});

test('foreground animal does not inherit invented distance or get blocked by forest and grass',()=>{
 const dog={...tiny('d','dog',450,120,'back'),visualDescription:'distant small brown dog'};
 const forest={...entity('forest','forest','object',0),position:{x:0,y:0,width:1000,height:1000}};
 const plan=sizePlan(dog,forest);plan.relations.push({subject:'d',object:'forest',relation:'inside'});
 const fixed=enlargeAnimalBoxes(plan,'یک سگ سیاه در جنگل').entities[1];
 assert.ok(span(fixed)>=750,JSON.stringify(fixed));assert.equal(fixed.depth,'front');
 assert.ok(fixed.position.y+fixed.position.height<=1000);
});
test('explicit Persian colors override stale names, and repeated animals can have distinct colors',()=>{
 const dog={...tiny('d','dog'),name:'brown dog',bodyColor:'#9b7653'};
 for(const [prompt,color] of [['یک سگ سیاه','#24242a'],['یک سگ آبی','#347bc5'],['یک سگ سفید','#f7f5ef'],['یک سگ قرمز کنار درخت سبز','#cc303f']]){
  assert.equal(animalRenderSpecs(reconcileAnimalAppearance(sizePlan(dog),prompt))[0].bodyColor,color,prompt);
 }
 const pair=sizePlan(dog,{...dog,id:'d2'});
 assert.deepEqual(animalRenderSpecs(reconcileAnimalAppearance(pair,'دو سگ یکی سیاه و یکی سفید')).map(a=>a.bodyColor),['#24242a','#f7f5ef']);
 const generic=sizePlan({...dog,name:'dog'},{...tiny('c','cat'),bodyColor:'#9b7653'});
 assert.equal(new Set(animalRenderSpecs(reconcileAnimalAppearance(generic,'سگ و گربه')).map(a=>a.bodyColor)).size,2);
});
test('old man rejects stale woman identity and facial geometry differs across age and gender',()=>{
 const stale={...human,character:{preset:'woman',gender:'female',age:'adult',hairStyle:'long',hairColor:'#38251e',faceShape:'oval'}};
 const elder=humanRenderSpecs(reconcileHumanIdentity(sizePlan(stale),'یک پیرمرد نشسته'))[0].actor;
 assert.equal(elder.gender,'male');assert.equal(elder.age,'older');assert.equal(elder.faceShape,'long');assert.equal(elder.hairStyle,'receding');
 assert.equal(elder.facialHair,'mustache');assert.equal(elder.hairColor,'#b4b4ba');
 assert.equal(humanIdentityHints('پیرزن').gender,'female');
 const actors=humanRenderSpecs(reconcileHumanIdentity(sizePlan({...human,name:'man'},{...human,id:'woman',name:'woman'},{...human,id:'child',name:'child'},{...human,id:'old',name:'پیرمرد'}),'چهار نفر')).map(s=>s.actor);
 assert.equal(new Set(actors.map(a=>a.faceShape)).size,4,JSON.stringify(actors.map(a=>a.faceShape)));
});

test('flying eagle and bird keep short tucked feet attached to the airborne body',()=>{
  const source=fs.readFileSync(require.resolve('../canvas-animal-figure.js'),'utf8');
  const flight=source.slice(source.indexOf("}else if(species==='eagle'||species==='bird'){"),source.indexOf("}else if(species==='turtle'){"));
  assert.match(flight,/legStartY=hoverY\+10/);
  assert.match(flight,/ankleY=hoverY\+22/);
  assert.match(flight,/species==='eagle'/);
  assert.doesNotMatch(flight,/lineTo\(\s*[-\d.]+\s*,\s*0\s*\)/,'flying feet must not extend down to the ground anchor');
});
