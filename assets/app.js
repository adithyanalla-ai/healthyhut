(function(){
'use strict';
var H=window.HH,C=H.cfg,$=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var ROOT=document.body.getAttribute('data-root')||'';
function ls(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var inr=function(n){return '₹'+Math.round(n).toLocaleString('en-IN')};
window.dataLayer=window.dataLayer||[];
function track(ev,p){var o=p||{};o.event=ev;window.dataLayer.push(o)}
/* traffic source: first-touch UTM or referrer, kept for the session */
function getSrc(){try{var s=sessionStorage.getItem('hh_src');if(s)return s;var q=new URLSearchParams(location.search),u=q.get('utm_source'),m=q.get('utm_medium'),c=q.get('utm_campaign'),r='';if(u){r=u+(m?'/'+m:'')+(c?'/'+c:'')}else if(document.referrer){try{var h=new URL(document.referrer).hostname.replace(/^www\./,'');if(h&&h!==location.hostname)r='referral/'+h}catch(e){}}if(!r)r='direct';sessionStorage.setItem('hh_src',r);return r}catch(e){return 'direct'}}
var SRC=getSrc();
/* optional lead log: posts only what the visitor submits, to C.logUrl */
function logLead(type,d){if(!C.logUrl)return;try{var b=d||{};b.type=type;b.source=SRC;b.page=location.pathname;b.time=new Date().toISOString();var body=JSON.stringify(b);if(navigator.sendBeacon){navigator.sendBeacon(C.logUrl,new Blob([body],{type:'text/plain'}))}else{fetch(C.logUrl,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:body,keepalive:true})}}catch(e){}}
function planNames(){return cart.filter(function(c){return c.type==='plan'}).map(function(c){return PN[c.id.split(':')[1]]||'plan'}).join(' | ')}
function toast(m){var t=$('#toast');if(!t)return;t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove('on')},2200)}
var DM={};H.dishes.forEach(function(d){DM[d.id]=d});
var CN={B:'Breakfast',L:'Lunch',S:'Snack',D:'Dinner'},PN={L:'Lite',BLS:'Balance',BLSD:'Complete'};
/* cart */
var cart=ls('hh_cart',[]);
function save(){lsSet('hh_cart',cart);render()}
function addItem(it){var f=cart.filter(function(c){return c.id===it.id})[0];if(f)f.qty+=it.qty;else cart.push(it);save();track('add_to_cart',{items:[{item_id:it.id,item_name:it.name,price:it.price,quantity:it.qty,currency:'INR'}]});toast('Added: '+it.name)}
function lineFor(spec,qty){var p=spec.split(':');var k=p[1];return {id:spec,name:PN[k]+' monthly plan ('+k.split('').map(function(m){return CN[m]}).join(' + ')+')',price:H.plans[k],qty:1,type:'plan',start:p[4]||''}}
function totals(){var sub=0;cart.forEach(function(c){sub+=c.price*c.qty});var gst=Math.round(sub*H.gst*100)/100;return {sub:sub,del:0,gst:gst,total:Math.round(sub+gst),hasPlan:true}}
function cross(){return ''}
function render(){var n=cart.reduce(function(a,c){return a+c.qty},0);$$('.cartn').forEach(function(e){e.textContent=n});
 var lines=cart.length?cart.map(function(c,i){return '<div class="line"><div><b>'+c.name+'</b><br><span class="muted">'+inr(c.price)+' per month'+'</span></div><div class="qty"><button data-q="'+i+':-1" aria-label="Decrease">-</button><input value="'+c.qty+'" readonly aria-label="Quantity"><button data-q="'+i+':1" aria-label="Increase">+</button></div></div>'}).join('')+cross():'<p class="muted">Your bag is empty. <a href="'+ROOT+'menu/index.html">Browse the menu</a></p>';
 $$('.cartlines').forEach(function(e){e.innerHTML=lines});
 var t=totals(),th='<div class="l"><span>Subtotal</span><span>'+inr(t.sub)+'</span></div><div class="l"><span>Delivery'+(t.hasPlan?' (included in plans)':'')+'</span><span>'+(t.del?inr(t.del):'Free')+'</span></div><div class="l"><span>GST ('+(H.gst*100)+'%)</span><span>'+inr(t.gst)+'</span></div><div class="l t"><span>Total</span><span>'+inr(t.total)+'</span></div>';
 $$('.carttot').forEach(function(e){e.innerHTML=th})}
document.addEventListener('click',function(e){
  var m=e.target.closest('[data-q]');if(m){var p=m.getAttribute('data-q').split(':'),i=+p[0],d=+p[1];cart[i].qty+=d;if(cart[i].qty<1)cart.splice(i,1);save();return}
 var qb=e.target.closest('[data-qstep]');if(qb){var inp=$('[data-qty]',qb.parentNode);inp.value=Math.max(1,(+inp.value||1)+(+qb.getAttribute('data-qstep')));return}
 if(e.target.closest('[data-bag]')){openBag();return}
 if(e.target.closest('[data-close]')){closeBag();return}
 if(e.target.closest('.menubtn')){$('#mainnav').classList.toggle('open')}
 if(e.target.closest('[data-wa]')){var w=e.target.closest('[data-wa]');var wt=w.getAttribute('data-wa');var wp=planNames(),we={source:SRC};if(wp)we.plan=wp;track('whatsapp_enquiry',we);logLead('whatsapp_enquiry',{text:wt});var l=document.createElement('a');l.href='https://wa.me/'+C.whatsapp+'?text='+encodeURIComponent(wt+' (via '+SRC+')');l.target='_blank';l.rel='noopener';document.body.appendChild(l);l.click();l.remove();e.preventDefault()}
});
function openBag(){$('#drawer').classList.add('on');$('#scrim').classList.add('on');render()}function closeBag(){$('#drawer').classList.remove('on');$('#scrim').classList.remove('on')}
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeBag()});
render();
(function(){var m=location.search.match(/[?&]add=([^&]+)/);if(m&&!window.__added){window.__added=1;try{addItem(lineFor(decodeURIComponent(m[1]),1))}catch(e){}}})();
/* delivery PIN checker */
function inHyd(pin){var n=+pin;return n>=500001&&n<=500100}
/* device PIN via OpenStreetMap Nominatim; resolves to a 6-digit string or '' on any failure, never rejects */
function devicePin(loc){return new Promise(function(res){try{var ac=new AbortController(),t=setTimeout(function(){ac.abort()},4000);fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat='+encodeURIComponent(loc.latitude)+'&lon='+encodeURIComponent(loc.longitude),{signal:ac.signal,headers:{'Accept':'application/json'}}).then(function(r){return r.ok?r.json():null}).then(function(j){clearTimeout(t);var pc=j&&j.address&&j.address.postcode;pc=pc?String(pc).replace(/\s+/g,''):'';res(/^\d{6}$/.test(pc)?pc:'')}).catch(function(){clearTimeout(t);res('')})}catch(x){res('')}})}
/* confirmation dialog when the typed PIN and the location PIN differ; resolves to the chosen PIN, or null if dismissed */
function pinModal(typed,dev,opener){return new Promise(function(res){var ov=document.createElement('div');ov.className='pmod';ov.innerHTML='<div class="pbox" role="dialog" aria-modal="true" aria-labelledby="pmt"><button type="button" class="px" aria-label="Close">&times;</button><h2 id="pmt">Confirm your PIN code</h2><p>You entered '+typed+', but your location shows '+dev+'. Which PIN should we check?</p><div class="pa"><button type="button" class="btn green" data-c="'+dev+'">Check '+dev+' (my location)</button><button type="button" class="btn ghost" data-c="'+typed+'">Check '+typed+' (what I typed)</button></div></div>';document.body.appendChild(ov);var box=$('.pbox',ov);
function fo(){return $$('button',box)}
function close(v){document.removeEventListener('keydown',kd,true);ov.parentNode.removeChild(ov);try{opener.focus()}catch(x){}res(v)}
function kd(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(null)}else if(e.key==='Tab'){var b=fo(),i=b.indexOf(document.activeElement);if(i<0){e.preventDefault();b[0].focus()}else if(e.shiftKey&&i===0){e.preventDefault();b[b.length-1].focus()}else if(!e.shiftKey&&i===b.length-1){e.preventDefault();b[0].focus()}}}
document.addEventListener('keydown',kd,true);
ov.addEventListener('click',function(e){var t=e.target.closest('button');if(!t)return;if(t.classList.contains('px'))close(null);else if(t.getAttribute('data-c'))close(t.getAttribute('data-c'))});
$('.btn.green',box).focus()})}
$$('.pin').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();var v=$('input[name=pin]',f).value.replace(/\D/g,''),ph=$('input[name=phone]',f).value.replace(/\D/g,''),o=$('.out',f.parentNode),wantLoc=$('input[name=loc]',f).checked;
 if(!/^\d{6}$/.test(v)){o.innerHTML='<span class="warn">Enter a valid 6-digit PIN code.</span>';return}
 if(ph&&!/^\d{10}$/.test(ph)){o.innerHTML='<span class="warn">Enter a 10-digit phone number, or leave it empty.</span>';return}
 track('delivery_pin_checked',{pin_length:6});
 function msgFor(p){var ok=inHyd(p);return {ok:ok,html:ok?'<span class="ok"><b>Yes, we deliver to you.</b> Healthy Hut delivers across Hyderabad, including PIN '+p+'.</span>':'Sorry, we deliver only within Hyderabad. PIN '+p+' is outside our delivery area. <a href="https://wa.me/'+C.whatsapp+'?text='+encodeURIComponent('Hi Healthy Hut, can you deliver to PIN '+p+'?')+'" target="_blank" rel="noopener">Ask us on WhatsApp</a> and we will confirm.'}}
 function send(loc,dp,ch){var m=msgFor(ch),body={_subject:'Healthy Hut delivery PIN check',pin:v,typed_pin:v,device_pin:dp||'',chosen_pin:ch,phone:ph||'not given',serviceable:m.ok?'yes':'no',page:location.href,time:new Date().toISOString()};
  if(loc){body.latitude=loc.latitude;body.longitude=loc.longitude;body.accuracy_m=Math.round(loc.accuracy);body.map='https://maps.google.com/?q='+loc.latitude+','+loc.longitude}else body.location=wantLoc?'not shared':'not asked';
  logLead('pin_check',{pin:v,typed_pin:v,device_pin:dp||'',chosen_pin:ch,phone:ph||'',serviceable:m.ok?'yes':'no'});track('delivery_pin_result',{serviceable:!!m.ok,source:SRC});
  o.innerHTML=m.html;var btn=$('button',f);btn.disabled=true;
  function done(okk){btn.disabled=false;o.innerHTML=m.html+(okk?'<br><span class="muted">Thanks, we have received your details.</span>':'')}
  var nm=($('input[name=name]',f)||{value:''}).value.trim();if(nm)body.name=nm;
  function viaForm(){try{var ifr=document.createElement('iframe');ifr.name='hhfs'+Date.now();ifr.style.display='none';document.body.appendChild(ifr);var fm=document.createElement('form');fm.method='POST';fm.action=C.formspree;fm.target=ifr.name;fm.style.display='none';Object.keys(body).forEach(function(k){var i=document.createElement('input');i.type='hidden';i.name=k;i.value=body[k];fm.appendChild(i)});document.body.appendChild(fm);fm.submit();setTimeout(function(){fm.remove();ifr.remove()},15000);return true}catch(x){return false}}
  if(C.logUrl){done(true);return}
  fetch(C.formspree,{method:'POST',headers:{'Accept':'application/json','Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){if(r.ok)done(true);else{viaForm();done(false)}}).catch(function(){viaForm();done(false)})}
 if(wantLoc&&navigator.geolocation){o.textContent='Checking...';navigator.geolocation.getCurrentPosition(function(p){devicePin(p.coords).then(function(dp){if(dp&&dp!==v){pinModal(v,dp,$('button',f)).then(function(c){if(!c){o.textContent='';return}send(p.coords,dp,c)})}else send(p.coords,dp,v)})},function(){send(null,'',v)},{timeout:8000})}else send(null,'',v)})});
/* menu filters + autocomplete */
var cards=$$('[data-fcard]');
function filt(){var q=($('#q')||{value:''}).value.toLowerCase(),c=($('#fcat')||{}).value,m=($('#fmillet')||{}).value,dt=($('#fdiet')||{}).value,n=0;
 cards.forEach(function(el){var ok=(!q||el.getAttribute('data-name').indexOf(q)>-1)&&(!c||el.getAttribute('data-cat')===c)&&(!m||el.getAttribute('data-millet').indexOf(m)>-1)&&(!dt||el.getAttribute('data-diet')===dt);el.style.display=ok?'':'none';if(ok)n++});
 var r=$('#fcount');if(r)r.textContent=n+' dishes'}
$$('#q,#fcat,#fmillet,#fdiet').forEach(function(e){e.addEventListener('input',filt)});
var q=$('#q');if(q){var ul=$('#acl');q.addEventListener('input',function(){var v=q.value.toLowerCase();if(v.length<2){ul.classList.remove('on');return}var hit=H.dishes.filter(function(d){return d.name.toLowerCase().indexOf(v)>-1}).slice(0,6);ul.innerHTML=hit.map(function(d){return '<li><a href="'+ROOT+'menu/'+d.id+'/index.html">'+d.name+'</a></li>'}).join('');ul.classList.toggle('on',hit.length>0);track('product_search',{search_term_length:v.length})});document.addEventListener('click',function(e){if(!e.target.closest('.ac'))ul.classList.remove('on')})}
/* plan buttons */
document.addEventListener('click',function(e){var b=e.target.closest('[data-plan]');if(!b)return;var p=b.getAttribute('data-plan').split('|');var d=new Date();d.setDate(d.getDate()+2);addItem(lineFor('plan:'+p[0]+':'+p[1]+':1:'+d.toISOString().slice(0,10),1));track('subscription_configured',{plan:PN[p[0]],value:H.plans[p[0]],currency:'INR'})});
/* checkout */
var co=$('#checkout');if(co){if(cart.length){var bt=totals();track('begin_checkout',{plan:planNames(),value:bt.total,currency:'INR',source:SRC})}co.addEventListener('submit',function(e){e.preventDefault();if(!cart.length){toast('Your bag is empty');return}
 var f=new FormData(co),t=totals();var lines=cart.map(function(c){return '- '+c.name+' x'+c.qty+' = '+inr(c.price*c.qty)+(c.start?' (start '+c.start+')':'')}).join('\n');
 var msg='New Healthy Hut order\n'+lines+'\nSubtotal '+inr(t.sub)+', delivery '+(t.del?inr(t.del):'free')+', GST '+inr(t.gst)+'\nTotal '+inr(t.total)+'\nName: '+f.get('name')+'\nPhone: '+f.get('phone')+'\nPIN: '+f.get('pin')+'\nAddress: '+f.get('addr')+'\nSlot: '+f.get('slot')+'\nNote: '+(f.get('note')||'-')+'\nSource: '+SRC;
 var od=ls('hh_orders',[]);od.unshift({date:new Date().toISOString().slice(0,10),lines:cart.slice(),total:t.total});lsSet('hh_orders',od.slice(0,20));lsSet('hh_addr',{name:f.get('name'),phone:f.get('phone'),pin:f.get('pin'),addr:f.get('addr')});
 track('generate_lead',{value:t.total,currency:'INR',plan:planNames(),source:SRC});logLead('order_request',{name:f.get('name'),phone:f.get('phone'),pin:f.get('pin'),address:f.get('addr'),slot:f.get('slot'),note:f.get('note')||'',items:cart.map(function(c){return c.name+' x'+c.qty}).join(' | '),total:t.total});
 var url='https://wa.me/'+C.whatsapp+'?text='+encodeURIComponent(msg);
 var l=document.createElement('a');l.href=url;l.target='_blank';l.rel='noopener';document.body.appendChild(l);l.click();l.remove();
 $('#cdone').innerHTML='<div class="notice"><b>Order request prepared.</b> WhatsApp should open with your order. If it did not, use the buttons below. We will reply with the payment link and delivery confirmation. Online payment is not enabled yet.<div class="row" style="margin-top:10px;gap:10px;flex-wrap:wrap"><a class="btn sm" href="'+url+'" target="_blank" rel="noopener">Open WhatsApp</a><button type="button" class="btn sm ghost" id="cpy">Copy order details</button></div><pre id="ordtxt" style="white-space:pre-wrap;font:inherit;font-size:.85rem;margin:10px 0 0;display:none"></pre></div>';
 var pre=$('#ordtxt');pre.textContent=msg;$('#cpy').addEventListener('click',function(){try{navigator.clipboard.writeText(msg).then(function(){toast('Order copied')},function(){pre.style.display='block'})}catch(x){pre.style.display='block'}})});
 var sa=ls('hh_addr',null);if(sa){['name','phone','pin','addr'].forEach(function(k){if(co.elements[k])co.elements[k].value=sa[k]||''})}}
/* account */
var ac=$('#acct');if(ac){var od=ls('hh_orders',[]);ac.innerHTML=od.length?od.map(function(o,i){return '<div class="plan"><b>'+o.date+'</b><ul>'+o.lines.map(function(l){return '<li>'+l.name+' x'+l.qty+'</li>'}).join('')+'</ul><p>Total '+inr(o.total)+'</p><button class="btn sm" data-re="'+i+'">Reorder</button></div>'}).join(''):'<p>No orders on this device yet. Orders you place appear here for quick reorder.</p>';
 ac.addEventListener('click',function(e){var b=e.target.closest('[data-re]');if(!b)return;od[+b.getAttribute('data-re')].lines.forEach(function(l){cart.push(l)});save();openBag()})}
/* consent + analytics */
var cs=ls('hh_consent',null),cb=$('#consent');
function loadTags(){if(window.__tags)return;window.__tags=1;if(C.gtm){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtm.js?id='+C.gtm;window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});document.head.appendChild(s)}}
if(cs===null&&cb&&(C.gtm||C.ga4||C.metaPixel))cb.classList.add('on');else if(cs==='yes')loadTags();
if(cb){$('#cyes').addEventListener('click',function(){lsSet('hh_consent','yes');cb.classList.remove('on');loadTags()});$('#cno').addEventListener('click',function(){lsSet('hh_consent','no');cb.classList.remove('on')})}
if(H.page){if(H.page.ev==='view_item')track('page_view',{page_path:location.pathname});else track(H.page.ev,H.page.p);if(/\/meal-subscriptions\/?(index\.html)?$/.test(location.pathname))track('view_item',{plan:'Lite | Balance | Complete'})}
})();

/* hero rotating hook */
(function(){var r=document.querySelector('.vtag .rot');if(!r)return;var w=r.getAttribute('data-words').split('|'),i=0,reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;if(reduce)return;
function type(t,n,cb){r.textContent=t.slice(0,n);if(n<t.length)setTimeout(function(){type(t,n+1,cb)},55);else setTimeout(cb,1900)}
function erase(n,cb){r.textContent=r.textContent.slice(0,n);if(n>0)setTimeout(function(){erase(n-1,cb)},28);else setTimeout(cb,250)}
function loop(){erase(r.textContent.length,function(){i=(i+1)%w.length;type(w[i],1,loop)})}setTimeout(loop,2200)})();

/* hero headline: middle line swaps */
(function(){var e=document.querySelector('.hero em.swap');if(!e||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))return;var w=e.getAttribute('data-words').split('|'),i=0;
setInterval(function(){e.classList.add('out');setTimeout(function(){i=(i+1)%w.length;e.textContent=w[i];e.classList.remove('out')},380)},3000);
/* lazy-load hero video after page load; skipped on Save-Data or reduced motion (poster stays) */
(function(){var v=document.querySelector('video[data-src]');if(!v)return;var c=navigator.connection;if(c&&c.saveData)return;if(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)return;function go(){v.src=v.getAttribute('data-src');v.removeAttribute('data-src');var p=v.play();if(p&&p.catch)p.catch(function(){})}if('IntersectionObserver' in window){window.addEventListener('load',function(){var io=new IntersectionObserver(function(en){if(en[0].isIntersecting){io.disconnect();go()}});io.observe(v)})}else window.addEventListener('load',go)})();
})();
