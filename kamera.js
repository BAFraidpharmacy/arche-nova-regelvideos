/* Karte fotografieren: Der Name wird auf dem Gerät gelesen (Tesseract) und im Glossar nachgeschlagen. */
window.KAMERA=({show,norm})=>{
const $=i=>document.getElementById(i),RATIO=.71,G=window.GLOSSAR;let stream=null,worker=null,busy=false,last=null,run=0;
document.body.insertAdjacentHTML('beforeend',`<dialog id="cam" aria-label="Karte fotografieren"><video id="cv" playsinline muted autoplay></video><canvas id="cs" hidden></canvas><div id="cf"><i></i></div><p id="ct" role="status"></p>
<div id="cb"><label class="cbtn" id="cpick">Foto wählen<input id="cfile" type="file" accept="image/*"></label><button id="cshot" aria-label="Auslösen"></button><button class="cbtn" id="cx">Schließen</button></div><label class="cbtn big" id="cnat" hidden>Kamera öffnen<input id="cfile2" type="file" accept="image/*" capture="environment"></label></dialog>`);
const dlg=$('cam'),say=t=>{$('ct').textContent=t};
const add=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error(src));document.head.append(s)});
// Erst beim ersten Öffnen laden, zusammen rund 6 MB
function engine(){return worker??=(async()=>{await Promise.all([window.Tesseract||add('ocr/tesseract.min.js'),window.OCR_DEU||add('ocr/deu.js')]);const u=p=>new URL(p,location.href).href,data=Uint8Array.from(atob(window.OCR_DEU),c=>c.charCodeAt(0));window.OCR_DEU=1;
 const w=await Tesseract.createWorker([{code:'deu',data}],1,{workerPath:u('ocr/worker.min.js'),corePath:u('ocr'),cacheMethod:'none'});await w.setParameters({tessedit_pageseg_mode:'6',user_defined_dpi:'300'});return w})().catch(e=>{worker=null;throw e})}
function stop(){stream?.getTracks().forEach(t=>t.stop());stream=null;$('cv').srcObject=null}
function close(){run++;busy=false;stop();if(dlg.open)dlg.close()}
async function open(){const me=++run;busy=false;$('cs').hidden=true;$('cv').hidden=false;$('cf').hidden=false;$('cb').hidden=false;$('cshot').disabled=true;$('cnat').hidden=true;if(!dlg.open)dlg.showModal();say('Kamera startet …');engine().catch(()=>{});
 try{const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1440}}});if(me!==run){s.getTracks().forEach(t=>t.stop());return}stream=s;$('cv').srcObject=s;await $('cv').play().catch(()=>{});$('cshot').disabled=false;$('cshot').focus();say('Karte gerade in den Rahmen halten')}
 catch(e){if(me!==run)return;$('cv').hidden=true;$('cf').hidden=true;$('cnat').hidden=false;say(e?.name==='NotAllowedError'?'Die Seite darf die Kamera nicht direkt nutzen. Nimm das Foto stattdessen mit der Kamera-App auf.':'Keine Kamera gefunden. Nimm das Foto mit der Kamera-App auf oder wähle eines aus.')}}
// Ausschnitt als Canvas; gleich: Graustufen mit gespreiztem Kontrast
function cut(src,x,y,w,h,W,gray){const c=document.createElement('canvas');c.width=W;c.height=Math.round(W*h/w);const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#888';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(src,x,y,w,h,0,0,c.width,c.height);
 if(gray){const d=g.getImageData(0,0,c.width,c.height),p=d.data,H=new Uint32Array(256);for(let i=0;i<p.length;i+=4){const v=(p[i]*.299+p[i+1]*.587+p[i+2]*.114)|0;p[i]=v;H[v]++}const n=p.length/4;let a=0,b=255,s=0;while(s+H[a]<n*.005)s+=H[a++];s=0;while(s+H[b]<n*.005)s+=H[b--];const k=255/Math.max(1,b-a);for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=Math.max(0,Math.min(255,(p[i]-a)*k));g.putImageData(d,0,0)}return c}
function shoot(){const v=$('cv'),V=v.getBoundingClientRect(),F=$('cf').getBoundingClientRect(),vw=v.videoWidth,vh=v.videoHeight;if(!vw)return;const z=Math.max(V.width/vw,V.height/vh),ox=(V.width-vw*z)/2,oy=(V.height-vh*z)/2;
 const full=cut(v,0,0,vw,vh,vw),r={x:(F.left-V.left-ox)/z,y:(F.top-V.top-oy)/z,w:F.width/z,h:F.height/z};navigator.vibrate?.(30);stop();read(full,[1,.88,1.12].map(s=>scale(r,s)))}
const scale=(r,s)=>({x:r.x+r.w*(1-s)/2,y:r.y+r.h*(1-s)/2,w:r.w*s,h:r.h*s});
async function file(f){if(!f)return;stop();let im;try{im=await createImageBitmap(f,{imageOrientation:'from-image'})}catch(e){im=new Image;im.src=URL.createObjectURL(f);try{await im.decode()}catch(e){say('Dieses Bild lässt sich nicht öffnen. Bitte ein anderes wählen.');return}}
 const W=im.width||im.naturalWidth,H=im.height||im.naturalHeight,k=Math.min(1,2600/Math.max(W,H)),full=cut(im,0,0,W,H,Math.round(W*k)),w=full.width,h=full.height,ch=Math.min(h,w/RATIO),r={w:ch*RATIO,h:ch,x:(w-ch*RATIO)/2,y:(h-ch)/2};read(full,[1,.85,.7,.56].map(s=>scale(r,s)))}
// Kleinster Abstand von a zu irgendeinem Teilstück von t
function near(a,t){let p=new Array(t.length+1).fill(0);for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=t.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==t[j-1]));p=c}return Math.min(...p)/a.length}
const CARD=G.filter(e=>/^\d{3} /.test(e[0])||e[0]==='Sponsorenzoo').map(e=>({e,n:norm(e[0].replace(/^\d{3} /,'').replace(/ \(.*/,''))})),
 ABLE=G.filter(e=>e[6]==='Tierfähigkeiten'&&!/^Aktion /.test(e[0])).concat(G.filter(e=>['Tarnung','Tauschen','Anpassen','Zuschnappen'].includes(e[0]))).map(e=>({e,n:norm(e[0])})),by=t=>G.find(e=>e[0]===t);
const RULE=[[/verfuegbarkiosk|baue(genau)?1bauwerk|bauebeliebigviele|bauebauwerke/,['Bauen (Aktion)']],[/spieletierkarten/,['Tiere (Aktion)','Tiere (Aktion) Seite II']],[/verbandsarbeit(en)?(mit|aus)|fuehre(genau)?1verbandsarbeit/,['Verband (Aktion)','Verband (Aktion) Seite II']],[/schnappezu|abwerfen.*zuschnappen/,['Karten (Aktion)','Karten (Aktion) Seite II']],[/spiele(genau)?1sponsorenkarte|mehreresponsorenkarten/,['Sponsoren (Aktion)','Sponsoren (Aktion) Seite II']],[/wildere1tier/,['Auswildern','Artenschutzprojekt unterstützen']],[/benoetigt.{0,40}symbol/,['Artenschutzprojekt unterstützen']]];
function title(t){const m=t.match(/[A-ZÄÖÜ][A-ZÄÖÜ\-. ]{4,}[A-ZÄÖÜ]/g)||[];return m.map(x=>x.trim().replace(/^(\S{1,2} )+|( \S{1,2})+$/g,'')).filter(x=>x.replace(/[^A-ZÄÖÜ]/g,'').length>5).sort((a,b)=>b.length-a.length)[0]||(t.match(/([A-ZÄÖÜ]{3,})[^A-Za-zÄÖÜäöü]+[A-Z][a-z]{2,} [a-z]{3,}/)||[])[1]||''}
function match(band,body){const t=norm(band),all=norm(band+' '+body),words=(band+' '+body).split(/[^A-Za-zÄÖÜäöüß]+/).map(norm);
 const c=CARD.map(o=>({...o,d:near(o.n,t)})).filter(o=>o.d<=(o.n.length<10?.15:.22)).sort((a,b)=>a.d-b.d||b.n.length-a.n.length)[0];
 const ab=ABLE.filter(o=>o.n.length<8?words.includes(o.n):near(o.n,all)<=.13).map(o=>o.e);
 const rules=c?[]:RULE.filter(r=>r[0].test(all)).slice(0,1).flatMap(r=>r[1]).map(by);return{card:c?.e,ab:rules.length?[]:ab,rules,title:title(band)}}
async function read(full,rects){if(busy)return;busy=true;const me=++run,cs=$('cs'),r0=rects[0],pv=cut(full,r0.x,r0.y,r0.w,r0.h,700);cs.width=pv.width;cs.height=pv.height;cs.getContext('2d').drawImage(pv,0,0);cs.hidden=false;$('cv').hidden=true;$('cf').hidden=true;$('cnat').hidden=true;$('cb').hidden=true;say('Ich lese die Karte …');
 const jpg=await new Promise(ok=>cut(full,r0.x-r0.w*.08,r0.y-r0.h*.08,r0.w*1.16,r0.h*1.16,1000).toBlob(ok,'image/jpeg',.88));let best=null,err=false;
 try{const w=await engine();if(me!==run)return;
  for(const r of rects){const a=(await w.recognize(cut(full,r.x,r.y+r.h*.46,r.w,r.h*.3,900,1))).data.text;if(me!==run)return;const b=(await w.recognize(cut(full,r.x,r.y+r.h*.6,r.w,r.h*.4,900,1))).data.text;if(me!==run)return;
   const m=match(a,b),s=(m.card?4:0)+(m.ab.length?2:0)+(m.rules.length?2:0)+(m.title?1:0);if(!best||s>best.s)best={...m,s};if(s>=3)break}
 }catch(e){err=true}
 if(me!==run)return;close();result(best,err,jpg)}
function result(m,err,jpg){const L=[];if(m?.card)L.push(m.card);m?.ab.forEach(e=>L.includes(e)||L.push(e));m?.rules.forEach(e=>e&&!L.includes(e)&&L.push(e));let head='',note='';const nice=s=>s.toLowerCase().replace(/(^|[\s-])\S/g,x=>x.toUpperCase());
 if(m?.card)head='Erkannt: '+m.card[0];
 else if(m?.rules.length)head='Erkannt: '+(m.rules[0][0].replace(/ \(.*/,''));
 else if(m?.title||m?.ab.length){head=m.title?'Gelesen: '+nice(m.title):'Erkannt: '+m.ab[0][0];if(/ZOO$/.test(m.title)){L.push(by('Endwertungskarte'));note='Das ist vermutlich eine Endwertungskarte. Was sie verlangt, steht auf der Karte selbst.'}else{L.push(by('Tierkarte lesen'));note=m.ab.length?'Ihre Fähigkeit:':'Zu dieser Karte gibt es keinen eigenen Eintrag. Ist es ein Tier, hilft dir das hier:'}}
 else{head='Karte nicht erkannt';note=err?'Die Texterkennung ließ sich nicht laden. Prüfe die Verbindung und versuch es noch einmal.':'Halte die Karte gerade in den Rahmen, ohne Spiegelung und nah genug, dass der Name gut lesbar ist. Oder tippe den Namen ins Suchfeld.'}
 last={jpg,entries:L,head};show(head,note,L,jpg)}
$('cx').onclick=close;$('cshot').onclick=()=>{if(!busy)shoot()};dlg.addEventListener('cancel',e=>{e.preventDefault();close()});dlg.addEventListener('close',stop);
for(const i of['cfile','cfile2'])$(i).onchange=e=>{const f=e.target.files[0];e.target.value='';file(f)};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&stream)close()});
return{open,last:()=>last,match}};
