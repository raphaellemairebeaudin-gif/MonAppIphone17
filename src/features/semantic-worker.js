// Dedicated, local multilingual semantic encoder. No text is sent to an inference API.
let extractor;
self.onmessage=async({data:m})=>{
 if(m?.type!=='rank'||!Array.isArray(m.examples)||m.examples.length>120)return;
 try{
  if(!extractor){const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js');env.allowLocalModels=false;env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;extractor=await pipeline('feature-extraction','Xenova/multilingual-e5-small',{revision:'ae61bf0193ce3851dc8a45147e459b04ed783d8a',quantized:true});}
  const input=['query: '+m.query.slice(0,800),...m.examples.map(x=>'passage: '+x.request.slice(0,400))];
  const vectors=await extractor(input,{pooling:'mean',normalize:true});
  const rows=vectors.tolist(),q=rows[0];const ranked=rows.slice(1).map((v,i)=>({i,score:v.reduce((s,x,j)=>s+x*q[j],0)})).sort((a,b)=>b.score-a.score).slice(0,3);
  self.postMessage({id:m.id,ranked});
 }catch{self.postMessage({id:m.id,error:true});}
};
