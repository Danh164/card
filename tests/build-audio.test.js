'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
test('Web build keeps music external and offline builds embed it',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'card-build-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const write=(p,data)=>{const f=path.join(dir,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);};
  write('build.js',fs.readFileSync(path.join(__dirname,'../build.js')));
  write('index.html','<html><head><script src="demo.js" defer></script></head><body></body></html>');
  write('demo.js',"const music='assets/audio/theme.mp3';const fx='assets/audio/effect.wav';");
  write('assets/audio/theme.mp3','song');write('assets/audio/effect.wav','fx');
  write('assets/fonts/nunito-LICENSE.txt','font1');write('assets/fonts/montserrat-LICENSE.txt','font2');
  write('node_modules/peerjs/LICENSE','license');write('node_modules/peerjs/dist/peerjs.min.js','// stub');
  execFileSync(process.execPath,[path.join(dir,'build.js')],{stdio:'pipe'});
  const web=fs.readFileSync(path.join(dir,'dist/index.html'),'utf8'),offline=fs.readFileSync(path.join(dir,'dist/Casino-TechNews.html'),'utf8');
  assert.match(web,/assets\/audio\/theme\.mp3/);assert.doesNotMatch(web,/data:audio\/mpeg/);
  assert.match(web,/data:audio\/wav;base64,/);
  assert.match(offline,/data:audio\/mpeg;base64,/);assert.doesNotMatch(offline,/assets\/audio\/theme\.mp3/);
  assert.equal(fs.readFileSync(path.join(dir,'dist/assets/audio/theme.mp3'),'utf8'),'song');
});
