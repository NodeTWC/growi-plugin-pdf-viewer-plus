import test from 'node:test';
import assert from 'node:assert/strict';
import {pdfAttachment,textOf} from '../src/detect.js';
const base='http://wiki.local:3000/wiki';
const id='1234567890abcdef12345678';
test('GROWI attachment links only',()=>{
 assert.deepEqual(pdfAttachment('/attachment/'+id,'マニュアル.PDF',base),{url:'http://wiki.local:3000/attachment/'+id,name:'マニュアル.PDF'});
 assert.ok(pdfAttachment('/download/'+id,'foo.pdf',base));
 for(const href of ['https://external.example/attachment/'+id,'javascript:alert(1)','/foo/'+id,'/attachment/not-an-id','//other.local/attachment/'+id])assert.equal(pdfAttachment(href,'manual.pdf',base),null);
 for(const name of ['photo.png','my.pdf.exe','ordinary page',''])assert.equal(pdfAttachment('/attachment/'+id,name,base),null);
});
test('React children names',()=>assert.equal(textOf(['file',{props:{children:'.pdf'}}]),'file.pdf'));
