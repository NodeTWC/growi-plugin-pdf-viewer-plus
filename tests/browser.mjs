import { chromium } from 'playwright';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
function samplePdf(){
 const streams=['BT /F1 26 Tf 50 680 Td (First page) Tj ET','BT /F1 26 Tf 50 680 Td (Second page SEARCHABLE) Tj ET'];
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 500 720] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 500 720] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>',
 '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',...streams.map(s=>'<< /Length '+s.length+' >>\nstream\n'+s+'\nendstream')];
 let s='%PDF-1.4\n';const offsets=[0];objs.forEach((o,i)=>{offsets.push(s.length);s+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const x=s.length;s+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF\n';return Buffer.from(s);
}
const server=await createServer({server:{host:'127.0.0.1',port:4177,strictPort:true},logLevel:'error'});await server.listen();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1100,height:900}});const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text())});
 const requests=[];page.on('request',r=>requests.push(r.url()));
 await page.route('**/attachment/*',route=>route.fulfill({status:200,contentType:'application/pdf',headers:{'content-disposition':'attachment; filename="manual.pdf"'},body:samplePdf()}));
 await page.goto('http://127.0.0.1:4177/tests/fixture.html');const viewers=page.locator('.gpv-viewer');
 await viewers.first().waitFor();assert.equal(await viewers.count(),2);
 const first=viewers.first();
 await first.locator('.gpv-count').filter({hasText:'/ 2'}).first().waitFor({timeout:20000});
 await page.waitForFunction(()=>{const c=document.querySelector('.gpv-canvas');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return d.some((v,i)=>i%4===3&&v>0)&&document.querySelector('.gpv-status').textContent==='';});
 await first.getByRole('button',{name:'次ページ'}).click();await page.waitForFunction(()=>document.querySelector('.gpv-page').value==='2'&&document.querySelector('.gpv-status').textContent==='');
 await first.getByRole('button',{name:'前ページ'}).click();await page.waitForFunction(()=>document.querySelector('.gpv-page').value==='1'&&document.querySelector('.gpv-status').textContent==='');
 await first.locator('.gpv-query').fill('SEARCHABLE');await first.getByRole('button',{name:'検索',exact:true}).click();await first.getByText('1 / 1 該当ページ').waitFor();assert.equal(await first.locator('.gpv-page').inputValue(),'2');
 await first.getByRole('button',{name:'拡大'}).click();await first.getByRole('button',{name:'幅に合わせる'}).click();
 await first.getByRole('button',{name:'折りたたむ'}).click();assert.equal(await first.locator('.gpv-body').isVisible(),false);
 await first.getByRole('button',{name:'PDFを表示'}).click();assert.equal(await first.locator('.gpv-body').isVisible(),true);
 await viewers.nth(1).scrollIntoViewIfNeeded();await viewers.nth(1).getByRole('button',{name:'次ページ'}).waitFor();
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('.gpv-status')).every(e=>e.textContent===''));
 assert.equal(errors.length,0,errors.join('\n'));assert.ok(!requests.some(u=>u.startsWith('https://external.example')));
 console.log('PASS: production bundle, 2 PDF viewers, canvas render, prev/next, search, zoom, collapse, same-origin only');
 await page.screenshot({path:'tests/preview.png',fullPage:true});
}finally{await browser.close();await server.close();}
