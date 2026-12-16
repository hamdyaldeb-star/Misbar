(function(){
  const r=document.documentElement;
  const tc=document.querySelector('meta[name="theme-color"]');
  function syncThemeColor(t){if(tc)tc.content=t==='dark'?'#0e1419':'#f7f8fa'}
  syncThemeColor(r.dataset.theme||'dark');
  const thBtn=document.getElementById('th');
  if(thBtn){
    thBtn.onclick=()=>{
      const n=r.dataset.theme==='dark'?'light':'dark';
      r.dataset.theme=n;
      try{localStorage.setItem('t',n)}catch(e){}
      syncThemeColor(n);
    };
  }
})();

