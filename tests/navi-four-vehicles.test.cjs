const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const names=['part0.txt','part1.txt','part2.txt','part3.txt','part4.txt'];
const source=names.map(n=>fs.readFileSync(path.join(root,'experiments/vehicles-src',n),'utf8')).join('');
test('assembled vehicle lab scripts parse',()=>{
 const scripts=source.split('<script>').slice(1).map(s=>s.split('</script>')[0]);
 assert.equal(scripts.length,2);
 for(const script of scripts)new Function(script);
});
test('custom vehicle blueprint validator accepts valid vector plans and rejects unsafe geometry',()=>{
 const start=source.indexOf('function validateVehicleBlueprint(v){');
 const end=source.indexOf('function parseAndValidatePlan',start);
 assert.ok(start>=0&&end>start,'validator must be present before plan parsing');
 const validate=new Function(source.slice(start,end)+';return validateVehicleBlueprint;')();
 const good={surface:'air',parts:[
  {type:'polygon',points:[[0,0],[1,0],[.5,1]],fill:'main'},
  {type:'ellipse',x:.8,y:.2,w:.1,h:.2,fill:'metal',animate:'propeller'},
  {type:'rect',x:.2,y:.2,w:.1,h:.1,fill:'glass'}
 ]};
 assert.equal(validate(good).parts.length,3);
 assert.throws(()=>validate({...good,parts:[...good.parts,{type:'rect',x:0,y:0,w:1,h:1,fill:'main',code:'x'}]}));
 assert.throws(()=>validate({...good,parts:[{type:'polygon',points:[[0,0],[1,1]],fill:'main'},...good.parts.slice(1)]}));
 assert.throws(()=>validate({...good,parts:[...good.parts,{type:'ellipse',x:.9,y:.9,w:.5,h:.5,fill:'main'}]}));
});
test('NAVI custom vehicle mode reaches the safe Canvas vector renderer',()=>{
 for(const token of ['mode=custom','vehicleBlueprint','vehicleName','surface از road|water|air|rail','function drawCustomVehicle','b.parts.forEach(draw)','kind===\'custom\''])assert.ok(source.includes(token),token);
 assert.doesNotMatch(source,/eval\s*\(|\.innerHTML\s*=/);
});
