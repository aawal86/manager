(()=> {
 if(document.getElementById('aawal-network-status'))return;
 const el=document.createElement('div');
 el.id='aawal-network-status';
 el.setAttribute('role','status');
 el.setAttribute('aria-live','polite');
 Object.assign(el.style,{position:'fixed',right:'12px',bottom:'12px',zIndex:'2147483000',padding:'7px 11px',borderRadius:'999px',font:'600 12px system-ui,sans-serif',boxShadow:'0 2px 12px #0002',pointerEvents:'none'});
 function paint(){
  const online=navigator.onLine;
  el.textContent=online?'● Online':'● Offline · Cached content';
  el.style.background=online?'#e5f6ed':'#fff0d8';
  el.style.color=online?'#176b43':'#8a5100';
  el.style.border='1px solid '+(online?'#a8dfbf':'#f0cf9a');
 }
 window.addEventListener('online',paint);
 window.addEventListener('offline',paint);
 document.addEventListener('DOMContentLoaded',paint);
 paint();
 document.body.appendChild(el);
 // Network status is useful on screen, but is never part of a printed report.
 const printStyle=document.createElement('style');
 printStyle.id='aawal-network-status-print-style';
 printStyle.textContent='@media print { #aawal-network-status { display:none !important; visibility:hidden !important; } }';
 (document.head||document.documentElement).appendChild(printStyle);
})();