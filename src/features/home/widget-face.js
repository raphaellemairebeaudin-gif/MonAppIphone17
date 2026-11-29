import { h, icon } from '../../core/ui.js?v=235';

export function widgetContent(w,values,width){
 const pairs=w.wide?values:[values];
 return pairs.slice(0,width===1?1:width===2?2:4);
}
export function widgetFace(w,values=w.read(),width=w.wide?4:2){
 const pairs=widgetContent(w,values,width);
 const [value,detail]=pairs[0]||['—',''];
 const label=h('div',{class:'home-widget-label'},icon(w.icon),h('span',{},width===1?(w.shortTitle||w.title):w.title));
 if(pairs.length<=1)return [label,h('strong',{class:'home-widget-value',title:String(value)},value),h('span',{class:'home-widget-detail',title:String(detail)},detail)];
 return [label,h('div',{class:'home-widget-metrics home-widget-metrics-'+pairs.length},...pairs.map(([v,d])=>h('div',{class:'home-widget-metric'},h('strong',{title:String(v)},v),h('span',{title:String(d)},d))))];
}
