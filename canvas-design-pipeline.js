/* NAVA unified Canvas design pipeline. */
(function(root){
'use strict';
async function renderLayer(options){
 const o=options||{};
 if(typeof o.generate!=='function'||typeof o.render!=='function')throw new Error('مسیر تولید و رسم لایه کامل نیست.');
 const code=await o.generate();
 if(typeof code!=='string'||!code.trim())throw new Error('کد ترسیم NAVI خالی است.');
 try{if(typeof o.validate==='function')o.validate(code);await o.render(code);return code}
 catch(error){if(error.providerLimited||typeof o.repair!=='function')throw error;if(typeof o.onStage==='function')o.onStage('repair',error);const repaired=await o.repair(code,error);if(typeof repaired!=='string'||!repaired.trim())throw new Error('کد اصلاح‌شده NAVI خالی است.');if(typeof o.validate==='function')o.validate(repaired);await o.render(repaired);return repaired}
}
async function createStill(options){
 const o=options||{};for(const name of ['analyze','assess','compose','render','validate','repair'])if(typeof o[name]!=='function')throw new Error('مرحله «'+name+'» در مسیر طراحی یکپارچه متصل نشده است.');
 if(!String(o.prompt||'').trim())throw new Error('موضوع طراحی خالی است.');
 if(typeof o.onStage==='function')o.onStage('analysis');
 let plan=await o.analyze(o.prompt,o.auth),assessment=o.assess(plan);
 if(assessment&&assessment.shouldRevise&&assessment.correction){if(typeof o.onStage==='function')o.onStage('quality-review',assessment);plan=await o.analyze(o.prompt,o.auth,assessment.correction);assessment=o.assess(plan)}
 if(typeof o.onStage==='function')o.onStage('composition',assessment);
 const code=await renderLayer({generate:()=>o.compose(o.prompt,plan,o.auth),validate:value=>o.validate(value,plan),render:(value)=>o.render(value,plan),repair:(value,error)=>o.repair(o.prompt,value,error,o.auth,plan),onStage:o.onStage});
 return {plan,code,assessment};
}
root.NavaCanvasDesignPipeline=Object.freeze({version:'1.0.0',renderLayer,createStill});
})(window);
