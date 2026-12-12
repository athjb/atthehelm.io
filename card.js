(function(){
  'use strict';
  var tray=document.getElementById('tray'),jsheet=document.getElementById('jsheet'),jcard=document.getElementById('jonathan');
  var form=document.getElementById('vform'),nameIn=document.getElementById('v-name'),emailIn=document.getElementById('v-email');
  var note=document.getElementById('v-note'),msg=document.getElementById('v-msg'),send=document.getElementById('v-send');
  var back=document.getElementById('v-back'),ret=document.getElementById('v-ret'),calLink=document.getElementById('v-cal');
  var hp=document.getElementById('v-website'),ask=document.getElementById('ask'),leave=document.getElementById('leave');
  var rest=document.querySelector('.r-rest');
  var KIT=form.getAttribute('action'),CAL='https://cal.com/atthehelm/product-leadership';
  var params=new URLSearchParams(location.search);
  var preview=params.has('preview');
  var simulateKit=preview||location.protocol==='file:';
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COPY={
    notes:{note:'For The Helm, notes on product and growth. Used only to send the notes.',action:'Leave your card',done:'Card left. Check your inbox to confirm.'},
    book:{note:'For thirty minutes with Jonathan. Your details carry into the calendar.',action:'Continue to calendar',done:'Card left. Opening the calendar.'}
  };
  var flow='notes',opener=null,busy=false,timer=0;
  form.noValidate=true;

  function state(){return tray.getAttribute('data-state');}
  function setState(s){tray.setAttribute('data-state',s);}
  function wait(ms){return new Promise(function(r){setTimeout(r,ms);});}
  /* long names shrink to fit the card rather than scroll off it */
  function fit(){
    nameIn.style.fontSize='';
    var base=parseFloat(getComputedStyle(nameIn).fontSize),s=base;
    var floor=Math.max(16,base*.55);while(nameIn.scrollWidth>nameIn.clientWidth+1&&s>floor){s=Math.max(floor,s-1);nameIn.style.fontSize=s+'px';}
  }
  function clearErr(){
    [nameIn,emailIn].forEach(function(i){i.removeAttribute('aria-invalid');});
    note.classList.remove('is-err');note.textContent=COPY[flow].note;
  }
  function err(field,text,html){
    field.setAttribute('aria-invalid','true');note.classList.add('is-err');
    if(html){note.innerHTML=html;}else{note.textContent=text;}
    field.focus();
  }
  function setEditable(on){[nameIn,emailIn].forEach(function(i){i.readOnly=!on;i.tabIndex=on?0:-1;});}
  function hideJonathan(on){
    jcard.inert=on;rest.inert=on;
    if(on){jsheet.setAttribute('aria-hidden','true');}else{jsheet.removeAttribute('aria-hidden');}
  }

  function openCard(f,from){
    if(state()!=='rest'){return;}
    clearTimeout(timer);flow=f;opener=from||null;
    tray.setAttribute('data-flow',f);
    form.reset();nameIn.style.fontSize='';setEditable(true);busy=false;send.disabled=false;form.removeAttribute('aria-busy');
    clearErr();send.textContent=COPY[f].action;msg.textContent='';
    hideJonathan(true);setState('open');
    setTimeout(function(){nameIn.focus({preventScroll:true});},reduce?0:260);
  }
  function closeCard(){
    var s=state();
    if(s==='rest'||s==='closing'||busy){return;}
    clearTimeout(timer);setState('closing');hideJonathan(false);
    if(location.hash==='#your-card'){history.replaceState(null,'',location.pathname+location.search);}
    setTimeout(function(){
      if(state()!=='closing'){return;}
      setState('rest');(opener||ask).focus({preventScroll:true});
    },reduce?0:500);
  }
  function leaveCard(){
    setEditable(false);msg.textContent=COPY[flow].done;setState('left');
    setTimeout(function(){(flow==='book'?calLink:ret).focus({preventScroll:true});},reduce?0:750);
  }
  function sendKit(n,m){
    if(simulateKit){return wait(650);} /* local preview: nothing is sent */
    var body=new FormData();
    body.append('email_address',m);
    body.append('fields[first_name]',n);
    return fetch(KIT,{method:'POST',body:body,headers:{'Accept':'application/json'},credentials:'omit'}).then(function(r){
      return r.json().catch(function(){return {};}).then(function(j){
        if(j&&j.status==='quarantined'){throw 'challenge';}
        if(!r.ok||(j&&j.status&&j.status!=='success')){throw 'failed';}
      });
    });
  }

  ask.addEventListener('click',function(e){
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey){return;}
    e.preventDefault();openCard('book',ask);
  });
  leave.addEventListener('click',function(e){e.preventDefault();openCard('notes',leave);});
  back.addEventListener('click',function(e){e.preventDefault();closeCard();});
  ret.addEventListener('click',function(e){e.preventDefault();closeCard();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&(state()==='open'||state()==='left')){closeCard();}});
  nameIn.addEventListener('input',function(){fit();if(note.classList.contains('is-err')){clearErr();}});
  emailIn.addEventListener('input',function(){if(note.classList.contains('is-err')){clearErr();}});
  window.addEventListener('resize',function(){if(state()!=='rest'){fit();}});

  form.addEventListener('submit',function(e){
    e.preventDefault();
    if(busy||state()!=='open'){return;}
    var n=nameIn.value.replace(/\s+/g,' ').trim(),m=emailIn.value.trim();
    if(!n){err(nameIn,'Please add your name to the card.');return;}
    if(!m){err(emailIn,'Please add your email.');return;}
    if(!emailIn.checkValidity()){err(emailIn,'That email does not look quite right.');return;}
    nameIn.value=n;emailIn.value=m;fit();
    if(hp.value){leaveCard();return;} /* a bot filled the hidden field: send nothing */
    if(flow==='book'){
      var url=CAL+'?name='+encodeURIComponent(n)+'&email='+encodeURIComponent(m);
      calLink.href=url;leaveCard();
      if(!preview){timer=setTimeout(function(){window.location.assign(url);},reduce?150:750);}
      return;
    }
    busy=true;send.disabled=true;form.setAttribute('aria-busy','true');send.textContent='Leaving your card\u2026';
    sendKit(n,m).then(function(){
      busy=false;form.removeAttribute('aria-busy');leaveCard();
    },function(reason){
      busy=false;send.disabled=false;form.removeAttribute('aria-busy');send.textContent=COPY.notes.action;
      if(reason==='challenge'){HTMLFormElement.prototype.submit.call(form);return;} /* Kit wants a human check: hand over to Kit's own page */
      err(emailIn,'',"That card did not reach the tray. Please try once more, or write to <a href=\"mailto:jon@atthehelm.io\">jon@atthehelm.io</a>.");
    });
  });

  if(location.hash==='#your-card'){openCard('notes',leave);}
  /* back from the calendar via the browser's back button: Jonathan's card again */
  window.addEventListener('pageshow',function(e){
    if(e.persisted&&state()!=='rest'){busy=false;setState('rest');hideJonathan(false);}
  });
})();
