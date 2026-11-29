export function computeLayout(ids, widgets, stored={}, gridVersion=4, override={}){
    const result={}, occupied=new Set();
    const fits=(row,col,width)=>col>=0&&col+width<=4&&row>=0&&Array.from({length:width},(_,i)=>!occupied.has(row*4+col+i)).every(Boolean);
    const place=(id,p)=>{
      const w=widgets.find(v=>v.id===id), width=p?.width===2||p?.width===4?p.width:(w.wide?4:2);
      let row=Number.isInteger(p?.row)?Math.max(0,Math.min(100,p.row)):0, col=Number.isInteger(p?.col)?p.col:0;
      if(!fits(row,col,width)){row=0;col=0;while(!fits(row,col,width)){if(++col>=4){col=0;row++;}}}
      result[id]={row,col,width};for(let i=0;i<width;i++)occupied.add(row*4+col+i);
    };
    // Le widget déplacé a priorité; les autres conservent leur place si possible.
    for(const id of Object.keys(override))if(ids.includes(id))place(id,override[id]);
    for(const id of ids)if(!result[id]&&stored[id]){const p=stored[id];place(id,gridVersion===4?p:{...p,col:p.col*2,width:p.width*2});}
    for(const id of ids)if(!result[id])place(id,null);
    return result;
  }
