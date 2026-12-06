// Dedicated worker: no Supabase credentials or application APIs are passed here.
const RUNTIME='https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.84/lib/index.js';
const MODEL='Qwen2.5-0.5B-Instruct-q4f16_1-MLC';
let engine=null;
self.onmessage=async({data:m})=>{
 if(m?.type!=='generate')return;
 const id=m.id;
 try{
  if(!engine){
   const {CreateMLCEngine,prebuiltAppConfig}=await import(RUNTIME);
   if(!prebuiltAppConfig.model_list.some(x=>x.model_id===MODEL))throw Error('model');
   engine=await CreateMLCEngine(MODEL,{initProgressCallback:p=>self.postMessage({id,type:'progress',progress:Math.max(0,Math.min(1,Number(p.progress)||0))})},{context_window_size:2048});
  }
  const result=await engine.chat.completions.create({messages:m.messages,temperature:0.15,max_tokens:480,stream:false,response_format:{type:'json_object'}});
  const choice=result.choices?.[0];self.postMessage({id,type:'result',content:choice?.finish_reason==='stop'?choice.message?.content:null});
 }catch{self.postMessage({id,type:'error'});}
};
