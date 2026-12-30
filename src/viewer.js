import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import './style.css';

GlobalWorkerOptions.workerSrc = worker;
const ASSET_BASE = new URL(/* @vite-ignore */ 'pdf-assets/', import.meta.url).href;
const LIMIT = 100 * 1024 * 1024;
const element=(tag,cls,text)=>{const e=document.createElement(tag); if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const btn=(name, action, title=name)=>{const b=element('button','gpv-button',name);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.addEventListener('click',action);return b;};

export function mountViewer(host, file) {
  let destroyed=false, doc=null, task=null, renderTask=null, pageNo=1, zoom=1, fit=true, renderSeq=0, searchSeq=0, matches=[], matchIndex=0, textCache=new Map();
  let visible=true, started=false, failed=false; const abort=new AbortController();
  const root=element('span','gpv-viewer'); root.setAttribute('role','region');root.setAttribute('aria-label',file.name+' PDF viewer');
  const header=element('span','gpv-header');
  const filename=element('span','gpv-file',file.name);filename.title=file.name;
  const collapse=btn('折りたたむ',()=>{visible=!visible;body.hidden=!visible;collapse.textContent=visible?'折りたたむ':'PDFを表示';collapse.setAttribute('aria-label',collapse.textContent);collapse.setAttribute('aria-expanded',String(visible));if(visible){if(!started)load();else render();}});
  collapse.setAttribute('aria-expanded','true');
  const open=element('a','gpv-link','別タブで開く');open.href=file.url;open.target='_blank';open.rel='noopener noreferrer';
  const download=element('a','gpv-link','保存');download.href=file.url;download.download=file.name;
  header.append(filename,collapse,open,download);
  const body=element('span','gpv-body');
  const toolbar=element('span','gpv-toolbar');
  const prev=btn('‹',()=>go(pageNo-1),'前ページ'); const next=btn('›',()=>go(pageNo+1),'次ページ');
  const pageInput=element('input','gpv-page');pageInput.type='number';pageInput.min='1';pageInput.value='1';pageInput.setAttribute('aria-label','ページ番号');pageInput.addEventListener('change',()=>go(Number(pageInput.value)));
  pageInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go(Number(pageInput.value));}});
  const total=element('span','gpv-count','/ —');
  const minus=btn('−',()=>changeZoom(-.25),'縮小');const plus=btn('+',()=>changeZoom(.25),'拡大');
  const fitBtn=btn('幅に合わせる',()=>{fit=true;zoom=1;render();});
  const zoomLabel=element('span','gpv-count','100%');
  const full=btn('全画面',async()=>{try{if(document.fullscreenElement===root)await document.exitFullscreen();else await root.requestFullscreen();}catch{status.textContent='このブラウザでは全画面を利用できません。';}});
  toolbar.append(prev,pageInput,total,next,minus,zoomLabel,plus,fitBtn,full);
  const searchbar=element('span','gpv-search');
  const searchInput=element('input','gpv-query');searchInput.type='search';searchInput.placeholder='PDF内の文字を検索';searchInput.setAttribute('aria-label','PDF内検索');
  const searchButton=btn('検索',()=>search());const previousHit=btn('前の結果',()=>jumpHit(-1));const nextHit=btn('次の結果',()=>jumpHit(1));
  const searchStatus=element('span','gpv-count','');searchStatus.setAttribute('aria-live','polite');
  searchInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();search();}});
  searchbar.append(searchInput,searchButton,previousHit,nextHit,searchStatus);
  const status=element('span','gpv-status','PDFを読み込み中…');status.setAttribute('aria-live','polite');
  const viewport=element('span','gpv-viewport'); const canvas=element('canvas','gpv-canvas');viewport.append(canvas);
  body.append(toolbar,searchbar,status,viewport);root.append(header,body);host.append(root);
  const controls=[prev,next,pageInput,minus,plus,fitBtn,searchInput,searchButton,previousHit,nextHit];
  controls.forEach(e=>e.disabled=true);
  function update(){prev.disabled=pageNo<=1;next.disabled=pageNo>=doc.numPages;pageInput.value=String(pageNo);pageInput.max=String(doc.numPages);total.textContent='/ '+doc.numPages;}
  function go(n){if(!doc||!Number.isFinite(n)){pageInput.value=pageNo;return;}pageNo=Math.max(1,Math.min(doc.numPages,Math.round(n)));render();}
  function changeZoom(delta){if(!doc)return;fit=false;zoom=Math.max(.5,Math.min(3,zoom+delta));render();}
  async function load(){
    if(started||destroyed)return;started=true;
    try{
      const response=await fetch(file.url,{credentials:'same-origin',redirect:'error',signal:abort.signal});
      if(!response.ok)throw Error('HTTP '+response.status);
      if(Number(response.headers.get('content-length'))>LIMIT)throw Error('100MBを超えるPDFは別タブから開いてください。');
      // Stream with a cap even if Content-Length is missing.
      let data;
      if(response.body){const reader=response.body.getReader();const parts=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>LIMIT){await reader.cancel();throw Error('100MBを超えるPDFは別タブから開いてください。');}parts.push(value);}data=new Uint8Array(size);let offset=0;for(const p of parts){data.set(p,offset);offset+=p.length;}}
      else {data=new Uint8Array(await response.arrayBuffer());if(data.length>LIMIT)throw Error('PDFが大きすぎます。');}
      if(!new TextDecoder().decode(data.subarray(0,1024)).includes('%PDF-'))throw Error('PDFファイルを取得できませんでした。');
      if(destroyed)return;
      task=getDocument({data,cMapUrl:ASSET_BASE+'cmaps/',cMapPacked:true,standardFontDataUrl:ASSET_BASE+'standard_fonts/',wasmUrl:ASSET_BASE+'wasm/',iccUrl:ASSET_BASE+'iccs/',isEvalSupported:false,enableXfa:false,useSystemFonts:true});
      task.onPassword=()=>{status.textContent='パスワード付きPDFです。別タブで開いてください。';failed=true;task.destroy().catch(()=>{});};
      doc=await task.promise;
      if(destroyed)return;
      controls.forEach(e=>e.disabled=false);update();await render();
    }catch(err){if(destroyed||failed)return;status.textContent='PDFを表示できません：'+(err?.message||'読み込みエラー')+'。元のリンクから確認できます。';canvas.hidden=true;}
  }
  async function render(){
    if(!doc||!visible||destroyed)return;
    const seq=++renderSeq;
    if(renderTask){renderTask.cancel();try{await renderTask.promise;}catch{}}
    if(seq!==renderSeq||destroyed)return;
    try{
      update();status.textContent='描画中…';
      const page=await doc.getPage(pageNo);if(destroyed||seq!==renderSeq)return;
      const original=page.getViewport({scale:1});
      const scale=fit?Math.min(2,Math.max(.25,(viewport.clientWidth-26)/original.width)):zoom;
      if(fit)zoom=scale;
      const vp=page.getViewport({scale});
      const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(12000000/(vp.width*vp.height)));
      canvas.width=Math.max(1,Math.floor(vp.width*ratio));canvas.height=Math.max(1,Math.floor(vp.height*ratio));
      canvas.style.width=vp.width+'px';canvas.style.height=vp.height+'px';canvas.hidden=false;
      zoomLabel.textContent=Math.round(scale*100)+'%';
      renderTask=page.render({canvas,viewport:vp,transform:ratio===1?undefined:[ratio,0,0,ratio,0,0]});
      await renderTask.promise;if(seq===renderSeq&&!destroyed)status.textContent='';
    }catch(err){if(seq===renderSeq&&!destroyed&&err?.name!=='RenderingCancelledException')status.textContent='ページを描画できません。';}
  }
  async function search(){
    if(!doc)return;
    const query=searchInput.value.trim().normalize('NFKC').toLocaleLowerCase();const seq=++searchSeq;matches=[];matchIndex=0;
    if(!query){searchStatus.textContent='';return;}
    try{
      for(let i=1;i<=doc.numPages;i++){
        if(destroyed||seq!==searchSeq)return;
        searchStatus.textContent='検索中 '+i+'/'+doc.numPages;
        if(!textCache.has(i)){const p=await doc.getPage(i);const c=await p.getTextContent();textCache.set(i,c.items.map(x=>x.str||'').join('').normalize('NFKC').toLocaleLowerCase());}
        if(textCache.get(i).includes(query))matches.push(i);
      }
      if(seq!==searchSeq||destroyed)return;
      if(matches.length){go(matches[0]);searchStatus.textContent='1 / '+matches.length+' 該当ページ';}else searchStatus.textContent='該当なし（画像PDFは検索不可）';
    }catch{if(!destroyed&&seq===searchSeq)searchStatus.textContent='検索できませんでした。';}
  }
  function jumpHit(delta){if(!matches.length)return;matchIndex=(matchIndex+delta+matches.length)%matches.length;go(matches[matchIndex]);searchStatus.textContent=(matchIndex+1)+' / '+matches.length+' 該当ページ';}
  let timer;const resize=new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{if(fit)render();},150);});resize.observe(viewport);
  const intersection=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){intersection.disconnect();if(visible)load();}},{rootMargin:'150px'});intersection.observe(root);
  return ()=>{destroyed=true;abort.abort();++searchSeq;++renderSeq;clearTimeout(timer);intersection.disconnect();resize.disconnect();renderTask?.cancel();task?.destroy().catch(()=>{});root.remove();};
}
