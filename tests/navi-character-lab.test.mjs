import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../navi-character-lab.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
const script = scripts.at(-1);

test('standalone NAVI character lab is syntactically valid and isolated from Video Studio', () => {
  assert.ok(script);
  assert.doesNotThrow(() => new Function(script));
  assert.ok(html.includes('id="apply"'));
  assert.ok(html.includes('id="scene"'));
  assert.ok(!html.includes('video-studio.js'));
  assert.ok(!html.includes('navi-canvas-design.html</script>'));
});

test('NAVI natural-language instructions produce constrained incremental JavaScript character commands', () => {
  assert.ok(script.includes('فقط ویژگی‌هایی را تغییر بده که کاربر صریحاً خواسته است'));
  assert.ok(script.includes('هیچ JSON، شیء تنظیمات، Markdown'));
  assert.ok(script.includes('setCharacter("gender"'));
  assert.ok(script.includes('setCharacterColor'));
  assert.ok(script.includes('isolatedContext:true'));
  assert.ok(script.includes('canvasCode:true'), 'Character Lab must request the backend direct-code parsing path');
  assert.ok(!script.includes('canvasCode:false'));
  assert.ok(script.includes('history:[]'));
  assert.ok(script.includes('saveToMemory:false'));
  assert.ok(script.includes('applyNaviCode(code)'));
});
test('character renderer applies body identity, clothing, face, and appearance settings', () => {
  for (const token of ['cfg.stature', 'cfg.body', 'cfg.age', 'cfg.hairStyle', 'cfg.facialHair', 'cfg.clothing', 'cfg.expression', 'cfg.glasses', 'cfg.headScale']) {
    assert.ok(script.includes(token), 'missing renderer support for ' + token);
  }
  assert.ok(script.includes('function capsule('));
  assert.ok(script.includes('function drawHuman('));
  assert.ok(script.includes('function drawDog('));
});

test('human movement supports standing, walking, running, waving, jumping, and pause', () => {
  for (const mode of ['stand', 'walk', 'run', 'wave', 'jump']) assert.ok(html.includes('data-mode="' + mode + '"'));
  assert.ok(script.includes("mode==='wave'"));
  assert.ok(script.includes("mode==='jump'"));
  assert.ok(script.includes('paused'));
  assert.ok(script.includes('requestAnimationFrame(loop)'));
});

test('character controls and PNG export are wired to the live renderer', () => {
  assert.ok(script.includes("addEventListener('input'"));
  assert.ok(script.includes("toDataURL('image/png')"));
  assert.ok(script.includes('updateView()'));
  assert.ok(script.includes('draw(time)'));
});

test('character identity supports gender, face shapes, hairstyle variety, detailed hands, and outfit silhouettes', () => {
  for (const token of ["gender:['female','male','androgynous']", "faceShape:['oval','round','angular','heart']", "'braid'", "'bob'", "const drawHand=", "shoulderWidth=", "hipWidth=", "/suit|formal|کت.?شلوار/", "/dress|لباس.?مجلسی|پیراهن.?زنانه/", "/doctor|پزشک|دکتر|coat|lab|آزمایشگاه/"]) {
    assert.ok(script.includes(token), 'missing character identity feature: ' + token);
  }
  assert.ok(script.includes('setCharacter("gender", "female|male|androgynous")'));
});

test('character lab asks NAVI for direct JavaScript commands, never a JSON config contract', () => {
  assert.ok(script.includes('هیچ JSON، شیء تنظیمات، Markdown'));
  assert.ok(script.includes('setCharacterColor'));
  assert.ok(script.includes('setCharacterNumber'));
  assert.ok(script.includes('function extractNaviCode(value,depth=0)'));
  assert.ok(script.includes('function applyNaviCode(source)'));
  assert.ok(!script.includes('nava.character.config.v1'));
  assert.ok(!script.includes('function findConfig('));
  assert.ok(script.includes('applyNaviCode(code)'));
});

test('shirt and trouser colors apply consistently to both sides of the body', () => {
  assert.ok(script.includes("leg('l',lh,lk,cfg.pants,false);leg('r',rh,rk,cfg.pants,true)"));
  assert.ok(script.includes("arm(shoulderL,la,le,garmentColor)"));
  assert.ok(script.includes("arm(shoulderR,ra,re,garmentColor)"));
  assert.ok(script.includes("const garmentColor=isDoctor||isChef?cfg.coatColor:cfg.shirt;"));
  assert.ok(script.includes("ctx.fillStyle=cfg.coatColor;"));
  assert.ok(!script.includes("arm(shoulderL,la,le,'#26799c')"));
  assert.ok(!script.includes("leg('l',lh,lk,'#243b68',false)"));
});

test('head orientation follows the torso lean during movement', () => {
  assert.ok(script.includes('function drawHead(x,y,blink,orientation=0,facing=-1)'));
  assert.ok(script.includes('ctx.rotate(orientation)'));
  assert.ok(script.includes(',lean,-1)'));
  assert.ok(script.includes('setCharacterColor("shirt", "#RRGGBB")'));
  assert.ok(script.includes('setCharacterColor("pants", "#RRGGBB")'));
});

test('character face and eyes are mirrored toward the intended left-facing direction', () => {
  assert.ok(script.includes('function drawHead(x,y,blink,orientation=0,facing=-1)'));
  assert.ok(script.includes('ctx.scale(facing,1)'));
  assert.ok(script.includes('const assignmentPattern='));
  assert.ok(script.includes('shirtColor'));
  assert.ok(script.includes('modePattern'));
  assert.ok(script.includes('هیچ دستور دیگری، فراخوانی تابع دیگر'));
  assert.ok(!script.includes('new Function(aiCode)'));
  assert.ok(!script.includes('eval('));
  assert.ok(script.includes('Math.floor(t*1.1)%37<2,lean,-1)'));
  assert.ok(script.includes('function parseExplicitCommand(command)'));
  assert.ok(script.includes('function applyManualColorControl(key,color)'));
  assert.ok(script.includes("input.dispatchEvent(new Event('input',{bubbles:true}))"));
  assert.ok(script.includes("for(const key of ['skin','hair','shirt','pants','coatColor'])$(key).addEventListener('input',e=>{cfg[key]=e.target.value;updateView()})"));
  assert.ok(script.includes('function applyManualColorChanges(changes)'));
  assert.ok(script.includes('if(Object.keys(explicit).length)applyConfig(explicit)'));
  assert.ok(script.includes('ظاهر معلم و عینک بدون وابستگی به سرویس آنلاین اعمال شد.'));
  assert.ok(script.includes('ارتباط با سرویس NAVI برقرار نشد'));
  assert.ok(script.includes("['زرد','#f4d03f']"));
  assert.ok(script.includes('if(hair)next.hair=color[1]'));
  assert.ok(script.includes('if(coat)next.coatColor=color[1];else if(shirt)next.shirt=color[1]'));
});

test('character library supports multiple independent editable profiles with account-scoped persistence', () => {
  for (const token of ['id="characterSelect"', 'id="newCharacter"', 'id="duplicateCharacter"', 'id="deleteCharacter"', 'id="saveCharacter"', 'id="characterName"']) {
    assert.ok(html.includes(token), 'missing character library control: ' + token);
  }
  for (const token of ['function accountScope()', 'nava_character_library_v1:', 'function sanitizeCharacterConfig(value)', 'function loadCharacterLibrary()', 'function persistCharacterLibrary()', 'characters.length>=30', 'active.config={...cfg}']) {
    assert.ok(script.includes(token), 'missing isolated character library behavior: ' + token);
  }
  assert.ok(script.includes('function wireCharacterLibrary()'));
  assert.ok(script.includes('activeCharacterId=chosen.id'));
  assert.ok(script.includes('config:{...cfg}'));
  assert.ok(script.includes('loadCharacterLibrary();wireCharacterLibrary();updateView()'));
  assert.ok(!script.includes('localStorage.setItem(TOKEN_KEY'));
});

test('Persian identity descriptors are deterministically mapped to full character traits', () => {
  assert.ok(script.includes(/دختر|خانم|زن(?:انه)?/.source));
  assert.ok(script.includes("next.gender='female'"));
  assert.ok(script.includes("next.hairStyle='long'"));
  assert.ok(script.includes("next.clothing='dress'"));
  assert.ok(script.includes("next.age='older'"));
  assert.ok(script.includes("next.facialHairColor='#d7d2c8'"));
  assert.ok(script.includes("next.hair='#a9a69f'"));
  assert.ok(script.includes("ctx.fillStyle=cfg.facialHairColor||cfg.hair"));
  assert.ok(script.includes("if(cfg.age==='older')"));
  assert.ok(script.includes("applyNaviCode(code);if(Object.keys(explicit).length)applyConfig(explicit)"));
});


test('female identity reverses hair placement independently from facial orientation', () => {
  assert.ok(script.includes("next.hairDirection='reverse'"));
  assert.ok(script.includes("ctx.scale(cfg.hairDirection==='reverse'?-1:1,1)"));
  assert.ok(script.includes("hairDirection:['normal','reverse']"));
});

test('explicit elderly male identity applies gray hair and beard colors through the color sanitizer', () => {
  assert.ok(script.includes("if(!/ریش|سبیل/.test(value))next.facialHairColor='#d7d2c8'"));
  assert.ok(script.includes("if(!/مو|موی/.test(value))next.hair='#a9a69f'"));
  assert.ok(script.includes("if(typeof value[key]==='string'&&/^#[0-9a-f]{6}$/i.test(value[key]))out[key]=value[key]"));
});

test('chef role descriptions produce a recognizable chef hat and preserve the role for the renderer', () => {
  assert.ok(script.includes("if(/آشپز|سرآشپز|chef|لباس آشپزی/.test(value)){next.clothing='chef';next.hat=false;next.stethoscope=false;}"));
  assert.ok(script.includes("if(/معلم|آموزگار|teacher/.test(value)){next.clothing='teacher';next.hat=false;next.stethoscope=false;}"));
  assert.ok(script.includes('function drawChefHat(x,y)'));
  assert.ok(script.includes("if(/chef|آشپز|سرآشپز/.test(outfit))drawChefHat(head.x,head.y)"));
  assert.ok(script.includes('نقش شغلی را از توصیف حذف نکن'));
});


test('explicit role accessories are parsed, persisted, and rendered by the Canvas character engine', () => {
  for (const token of ["if(/پزشک(?:\\s|$)|دکتر|doctor/.test(value)){next.clothing='doctor';next.hat=true;next.stethoscope=true;}", "if(/عینک/.test(value))next.glasses=true;", "if(/کلاه/.test(value))next.hat=true;", "if(typeof value.hat==='boolean')out.hat=value.hat;", "if(typeof value.stethoscope==='boolean')out.stethoscope=value.stethoscope;", "if(typeof value.glasses==='boolean')out.glasses=value.glasses;", "function drawRoleHat(x,y,medical=false)", "function drawStethoscope(shoulder,hip)", "if(cfg.hat)drawRoleHat(head.x,head.y,/doctor|پزشک|دکتر/.test(outfit));", "if(cfg.stethoscope)drawStethoscope(shoulder,hip)", "ctx.roundRect(-19*k,-13*k,17*k,16*k,5*k)"]) assert.ok(script.includes(token), 'missing role accessory support: '+token);
});

test('hair and coat colors are parsed independently from multi-color Persian instructions', () => {
  const match = script.match(/function parseExplicitCommand\\(command\\)\\{[\\s\\S]*?\\nreturn next;\\n\\}/);
  assert.ok(match);
  const parse = new Function(match[0] + '; return parseExplicitCommand;')();
  assert.deepEqual(parse('موهاش رو مشکی کن و روپوشش رو سفید کن'), { hair:'#26313b', coatColor:'#f4f0e5' });
  assert.deepEqual(parse('روپوشش رو سبز کن و موهاش رو قهوه‌ای کن'), { hair:'#8b5a2b', coatColor:'#22c55e' });
  assert.deepEqual(parse('موها و روپوشش رو آبی کن'), { hair:'#2d91b9', coatColor:'#2d91b9' });
  assert.deepEqual(parse('پیراهن رو زرد کن و موها رو مشکی کن'), { hair:'#26313b', shirt:'#f4d03f' });
});

test('role accessory language parsing produces the exact flags before any NAVI response', () => {
  const match = script.match(/function parseExplicitCommand\(command\)\{[\s\S]*?\nreturn next;\n\}/);
  assert.ok(match, 'explicit command parser must be extractable for behavioral tests');
  const parse = new Function(match[0] + '; return parseExplicitCommand;')();
  const teacher = parse('معلم با عینک');
  assert.equal(teacher.glasses, true);
  assert.equal(teacher.clothing, 'teacher');
  const doctor = parse('پزشک با روپوش سفید و گوشی پزشکی');
  assert.equal(doctor.clothing, 'doctor');
  assert.equal(doctor.hat, true);
  assert.equal(doctor.stethoscope, true);
  const cap = parse('پزشک با کلاه پزشکی');
  assert.equal(cap.hat, true);
});

test('direct NAVI assignments preserve accessory flags and glasses render as a foreground face overlay', () => {
  assert.ok(script.includes('(glasses|hat|stethoscope)'));
  assert.ok(script.includes("setCharacterFlag(\"'+boolKey+'\", '+boolValue+"));
  assert.ok(script.includes('function drawGlasses(rx,ry)'));
  const hairRestore = script.indexOf("ctx.restore();if(cfg.glasses)drawGlasses(rx,ry);ctx.restore()}");
  assert.ok(hairRestore >= 0, 'glasses must render after restoring the hair-direction transform');
  assert.ok(script.includes("ctx.roundRect(-19*k,-13*k,17*k,16*k,5*k)"));
  assert.ok(script.includes("ctx.roundRect(2*k,-13*k,17*k,16*k,5*k)"));
});

test('medical hat and stethoscope use visible foreground geometry without changing the base character', () => {
  assert.ok(script.includes('function drawRoleHat(x,y,medical=false)'));
  assert.ok(script.includes('ctx.translate(x,y-33*k)'));
  assert.ok(script.includes('ctx.fillRect(-7.5*k,-12*k,15*k,5*k)'));
  assert.ok(script.includes('function drawStethoscope(shoulder,hip)'));
  assert.ok(script.includes('ctx.quadraticCurveTo(sx+18,sy+53,sx+16,sy+66)'));
  assert.ok(script.includes('if(cfg.hat)drawRoleHat(head.x,head.y,/doctor|پزشک|دکتر/.test(outfit))'));
  assert.ok(script.includes('if(cfg.stethoscope)drawStethoscope(shoulder,hip)'));
  assert.ok(script.includes('const base={x:570,y:458}'), 'base character geometry must remain unchanged');
});

test('explicit Persian accessory commands support both adding and removing individual accessories', () => {
  const match = script.match(/function parseExplicitCommand\(command\)\{[\s\S]*?\nreturn next;\n\}/);
  assert.ok(match);
  const parse = new Function(match[0] + '; return parseExplicitCommand;')();
  assert.deepEqual(parse('پزشک با روپوش سفید، عینک، کلاه پزشکی و گوشی پزشکی'), {
    coatColor: '#f4f0e5', clothing: 'doctor', hat: true, stethoscope: true, glasses: true
  });
  assert.deepEqual(parse('عینک بردار، کلاه را حذف کن و گوشی پزشکی را بردار'), {
    glasses: false, hat: false, stethoscope: false
  });
  assert.deepEqual(parse('پزشک بدون عینک و بدون گوشی پزشکی و بدون کلاه'), {
    clothing: 'doctor', hat: false, stethoscope: false, glasses: false
  });
  assert.deepEqual(parse('گوشی پزشکی بذار'), { stethoscope: true });
  assert.deepEqual(parse('گوشی پزشکی را بردار'), { stethoscope: false });
});

test('applyConfig accepts boolean accessory flags and preserves untouched base character settings', () => {
  const sanitizeMatch = script.match(/function sanitizeCharacterConfig\(value\)\{[\s\S]*?\nfunction loadCharacterLibrary/);
  assert.ok(sanitizeMatch, 'character config sanitizer must be extractable');
  const sanitizeSource = sanitizeMatch[0].replace(/\nfunction loadCharacterLibrary$/, '');
  const defaults = { skin:'#d99b70', hair:'#26313b', shirt:'#2d91b9', pants:'#263f70', shoes:'#f5f1e8', age:'adult', gender:'androgynous', body:'average', stature:'average', faceShape:'oval', hairStyle:'short', facialHair:'none', facialHairColor:'#26313b', hat:false, stethoscope:false, hairDirection:'normal', clothing:'casual', expression:'friendly', glasses:false, headScale:1 };
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const sanitize = new Function('defaults', 'clamp', sanitizeSource + '; return sanitizeCharacterConfig;')({...defaults}, clamp);
  const applyMatch = script.match(/function applyConfig\(next\)\{[^\n]*\}/);
  assert.ok(applyMatch, 'applyConfig must be extractable');
  const factory = new Function('initialCfg', 'sanitizeCharacterConfig', 'updateView', 'clamp', 'defaults',
    'let cfg = initialCfg; ' + applyMatch[0] + '; return { applyConfig, getConfig: () => cfg };');
  const harness = factory({...defaults}, sanitize, () => {}, clamp, defaults);
  harness.applyConfig({ glasses:true, hat:true, stethoscope:true, headScale:1.12, clothing:'doctor' });
  let actual = harness.getConfig();
  assert.equal(actual.glasses, true);
  assert.equal(actual.hat, true);
  assert.equal(actual.stethoscope, true);
  assert.equal(actual.headScale, 1.12);
  assert.equal(actual.clothing, 'doctor');
  assert.equal(actual.skin, defaults.skin);
  assert.equal(actual.hair, defaults.hair);
  harness.applyConfig({ glasses:false, hat:false, stethoscope:false });
  actual = harness.getConfig();
  assert.equal(actual.glasses, false);
  assert.equal(actual.hat, false);
  assert.equal(actual.stethoscope, false);
  assert.equal(actual.clothing, 'doctor');
});

test('glasses are rendered after the hair-direction transform is restored but before the face transform closes', () => {
  assert.ok(script.includes("ctx.restore();if(cfg.glasses)drawGlasses(rx,ry);ctx.restore()}"));
  assert.ok(script.includes('const k=rx/29'));
});

test('chef coat color is applied uniformly to the chef jacket and apron', () => {
  assert.ok(script.includes("isChef=/chef|آشپز|سرآشپز/.test(outfit)"));
  assert.ok(script.includes("const garmentColor=isDoctor||isChef?cfg.coatColor:cfg.shirt;"));
  assert.ok(script.includes("const apronWidth=cfg.body==='heavy'?31:cfg.body==='broad'?25:17;ctx.fillStyle=cfg.coatColor;"));
  const match = script.match(/function parseExplicitCommand\(command\)\{[\s\S]*?\nreturn next;\n\}/);
  assert.ok(match);
  const parse = new Function(match[0] + '; return parseExplicitCommand;')();
  assert.deepEqual(parse('آشپز با روپوش سبز'), { coatColor: '#22c55e', clothing: 'chef', hat: false, stethoscope: false });
});

test('male identity clears incompatible long-hair direction and applies locally without NAVI', () => {
  const match = script.match(/function parseExplicitCommand\(command\)\{[\s\S]*?\nreturn next;\n\}/);
  assert.ok(match);
  const parse = new Function(match[0] + '; return parseExplicitCommand;')();
  assert.deepEqual(parse('مرد'), { gender: 'male', hat: false, stethoscope: false, clothing: 'casual', hairDirection: 'normal', hairStyle: 'short' });
  assert.ok(script.includes('ویژگی‌های پایه مرد بدون وابستگی به سرویس آنلاین اعمال شد.'));
});


test('Persian body-build descriptors deterministically select heavy, slim, broad, and athletic body types', () => {
  const match = script.match(/function parseExplicitCommand\(command\)\{[\s\S]*?\nreturn next;\n\}/);
  assert.ok(match, 'explicit command parser must be extractable');
  const parse = new Function(match[0] + '; return parseExplicitCommand;')();
  assert.equal(parse('آشپز چاق').body, 'heavy');
  assert.equal(parse('مرد تپل با سبیل').body, 'heavy');
  assert.equal(parse('آشپز فربه').body, 'heavy');
  assert.equal(parse('مرد لاغر').body, 'slim');
  assert.equal(parse('مرد چهارشانه').body, 'broad');
  assert.equal(parse('مرد ورزشکار').body, 'athletic');
  assert.equal(parse('آشپز چاق').clothing, 'chef');
});

test('heavy body has a visibly expanded torso, limbs, belly contour, and chef apron', () => {
  assert.ok(script.includes("cfg.body==='heavy'?1.55"));
  assert.ok(script.includes("isHeavy?1.95:isBroad?1.45:bodyFactor"));
  assert.ok(script.includes('bellyDepth=isHeavy?22:isBroad?9:0'));
  assert.ok(script.includes('ctx.bezierCurveTo(shoulder.x+waistWidth*1.65'));
  assert.ok(script.includes("cfg.body==='heavy'?31:cfg.body==='broad'?25:17"));
});


test('long hairstyles render rear locks behind the face and keep the front hair cap above facial features', () => {
  const head = script.slice(script.indexOf('function drawHead('), script.indexOf('function drawHuman('));
  assert.ok(head.includes("const hasLongHair=['long','ponytail','braid','bob'].includes(cfg.hairStyle)"));
  const rearLayer = head.indexOf('const hasLongHair=');
  const faceLayer = head.indexOf('ctx.fillStyle=cfg.skin;');
  const frontHairLayer = head.indexOf("else if(cfg.hairStyle==='long'");
  assert.ok(rearLayer >= 0 && rearLayer < faceLayer, 'long side locks must be painted before the face');
  assert.ok(frontHairLayer > faceLayer, 'front hair cap must remain above the face');
  assert.ok(head.includes('rx-13,-ry*.34'), 'front cap should stay on the upper forehead, not descend over the face');
  assert.ok(head.includes('ry+19'), 'long hair should extend behind the jawline');
});
