import { pdfAttachment, textOf } from './src/detect.js';
import { mountViewer } from './src/viewer.js';
const NAME='growi-plugin-pdf-viewer-plus';
const installs=[];
let enabled=false;
const activeViewers=new Set();
function managedMount(host,file){
  const dispose=mountViewer(host,file);
  const cleanup=()=>{if(activeViewers.delete(cleanup))dispose();};
  activeViewers.add(cleanup);return cleanup;
}
function wrapAnchor(React, Original='a'){
  const h=React.createElement;
  return function PdfAwareAnchor(props){
    const file=pdfAttachment(props.href,textOf(props.children)||props.title||props.download,location.href);
    const target=React.useRef(null);
    React.useEffect(()=>{
      if(!enabled||!file||!target.current)return;
      return managedMount(target.current,file);
    },[file?.url,file?.name]);
    const original=h(Original,props);
    if(!file||!enabled)return original;
    // Keep the original GROWI link (including permissions and event handlers).
    return h('span',{'data-gpv-direct':'true'},original,h('span',{ref:target}));
  };
}
function wrapAttachment(React, Original){
  if(!Original)return Original;
  const h=React.createElement;
  return function PdfAwareAttachment(props){
    const source=React.useRef(null), target=React.useRef(null);
    React.useEffect(()=>{
      if(!enabled)return;
      const src=source.current, dest=target.current;
      if(!src||!dest)return;
      let active=null,cleanup;
      const inspect=()=>{
        if(!enabled)return;
        let file=null;
        for(const a of src.querySelectorAll('a[href]')){
          if(a.closest('[data-gpv-direct]')||a.closest('[data-gpv-attachment]')!==src.parentElement)continue;
          file=pdfAttachment(a.getAttribute('href'),a.textContent.trim(),location.href)
            || pdfAttachment(a.getAttribute('href'),a.getAttribute('download'),location.href)
            || pdfAttachment(a.getAttribute('href'),a.getAttribute('title'),location.href);
          if(file)break;
        }
        if(active?.url===file?.url&&active?.name===file?.name)return;
        cleanup?.();active=file;cleanup=file?managedMount(dest,file):undefined;
      };
      const observer=new MutationObserver(inspect);observer.observe(src,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['href','title','download']});inspect();
      return ()=>{observer.disconnect();cleanup?.();};
    },[]);
    return h('span',{'data-gpv-attachment':'true'},h('span',{ref:source},h(Original,props)),h('span',{ref:target}));
  };
}
function installGenerator(generators,custom,base,React){
  if(typeof generators[base]!=='function'&&typeof generators[custom]!=='function')return;
  const original=generators[custom];const delegate=typeof original==='function'?original:generators[base];
  const wrapperCache=new WeakMap();
  const wrap=(name,tag)=>{if(typeof tag==='object'||typeof tag==='function'){let cached=wrapperCache.get(tag);if(!cached){cached=name==='a'?wrapAnchor(React,tag):wrapAttachment(React,tag);wrapperCache.set(tag,cached);}return cached;}return name==='a'?defaultAnchor:tag;};
  const defaultAnchor=wrapAnchor(React);
  const replacement=function(...args){
    const options=delegate.apply(this,args);if(!enabled||!options?.components)return options;
    const components={...options.components};
    components.a=wrap('a',components.a||'a');
    if(components.attachment)components.attachment=wrap('attachment',components.attachment);
    if(components.ref)components.ref=wrap('ref',components.ref);
    return {...options,components};
  };
  generators[custom]=replacement;
  installs.push(()=>{if(generators[custom]===replacement)generators[custom]=original;});
}
export function activate(){
  if(enabled)return;
  const facade=window.growiFacade;const generators=facade?.markdownRenderer?.optionsGenerators;const React=facade?.react;
  if(!generators||!React?.useEffect){console.warn('[PDF Viewer Plus] GROWI markdown renderer unavailable');return;}
  enabled=true;
  installGenerator(generators,'customGenerateViewOptions','generateViewOptions',React);
  installGenerator(generators,'customGeneratePreviewOptions','generatePreviewOptions',React);
}
export function deactivate(){
  enabled=false;for(const cleanup of [...activeViewers])cleanup();while(installs.length)installs.pop()();
  // GROWI may not re-render existing markdown until refresh.
}
window.pluginActivators??={};
window.pluginActivators[NAME]={activate,deactivate};
