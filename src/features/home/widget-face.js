import { h, icon } from '../../core/ui.js?v=224';

export function widgetFace(w,values=w.read(),width=2){
    if(width===1){
      const [value,detail]=w.wide?(values[0]||['—','']):values;
      return [h('div',{class:'home-widget-label'},icon(w.icon),h('span',{},w.title)),h('strong',{class:'home-widget-value'},value),h('span',{class:'home-widget-detail'},detail)];
    }
    if(w.wide)return [h('div',{class:'home-widget-label'},icon(w.icon),h('span',{},w.title)),h('div',{class:'home-widget-metrics'},...values.map(([value,detail])=>h('div',{class:'home-widget-metric'},h('strong',{},value),h('span',{},detail))))];
    const [value,detail]=values;
    return [h('div',{class:'home-widget-label'},icon(w.icon),h('span',{},w.title)),h('strong',{class:'home-widget-value'},value),h('span',{class:'home-widget-detail'},detail)];
  }
