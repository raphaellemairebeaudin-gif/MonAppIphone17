// Images are decoded and re-encoded locally: no remote URLs or original EXIF.
export const RICH_LIMIT=4000000;
export function safePhoto(value){
 return typeof value==='string'&&value.length<=400000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value)?value:null;
}
export async function compressPhoto(file){
 if(!file||!file.size||file.size>30*1024*1024)throw Error('Choisis une photo de moins de 30 Mo.');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Cette photo ne peut pas être ouverte. Essaie une photo JPEG ou PNG.'));img.src=url;});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('Photo invalide.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Impossible de préparer la photo.');
  for(const max of [1600,1280,960,720,480]){
   const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.85,.72,.58]){
    const data=canvas.toDataURL('image/jpeg',quality);
    if(safePhoto(data)){canvas.width=canvas.height=1;return data;}
   }
  }
  throw Error('La photo est trop volumineuse.');
 }finally{URL.revokeObjectURL(url);}
}
