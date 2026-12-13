// Dedicated, local multilingual semantic encoder. No text is sent to an inference API.
let extractor;const cache=new Map();
self.onmessage=async({data:m})=>{
 if(m?.type!=='rank'||!Array.isArray(m.examples)||m.examples.length>120)return;
 try{
  if(!extractor){const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js');env.allowLocalModels=false;env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;extractor=await pipeline('feature-extraction','Xenova/multilingual-e5-small',{revision:'ae61bf0193ce3851dc8a45147e459b04ed783d8a',quantized:true});}
  const embed=async input=>(await extractor(input,{pooling:'mean',normalize:true})).tolist();
  const [q]=await embed(['query: '+m.query.slice(0,800)]);
  const docs=m.examples.map(x=>'passage: '+x.request.slice(0,400));
  const missing=[...new Set(docs.filter(x=>!cache.has(x)))];
  for(let i=0;i<missing.length;i+=4){const batch=missing.slice(i,i+4),rows=await embed(batch);batch.forEach((x,j)=>cache.set(x,rows[j]));}
  const ranked=docs.map((x,i)=>({i,score:cache.get(x).reduce((s,v,j)=>s+v*q[j],0)})).sort((a,b)=>b.score-a.score).slice(0,3);
  while(cache.size>160)cache.delete(cache.keys().next().value);
  self.postMessage({id:m.id,ranked});
 }catch{self.postMessage({id:m.id,error:true});}
};
