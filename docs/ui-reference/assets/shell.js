// Shared shell + icon injection + annotation overlay for mockups
(function(){
  const I = (n,cls='') => `<span class="ic ${cls}">${(window.ICONS||{})[n]||''}</span>`;
  window.I = I;
  const learnerNav = [
    ['g','Học tập'],
    ['dashboard','home','Tổng quan','/dashboard'],
    ['path','map','Lộ trình học','/learn'],
    ['review','repeat','Ôn tập','/review','24'],
    ['catalog','book','Kho từ vựng','/vocabulary'],
    ['g','Theo dõi'],
    ['progress','chart','Tiến độ','/progress'],
    ['history','history','Lịch sử học','/history'],
    ['g','Mở rộng'],
    ['story','sparkles','Truyện AI','/story','Beta'],
    ['speaking','mic','Luyện phát âm','/speaking','Beta'],
  ];
  const adminNav = [
    ['g','Quản trị'],
    ['a-dash','gauge','Tổng quan hệ thống','/admin'],
    ['a-users','users','Người dùng','/admin/users'],
    ['a-vocab','database','Từ vựng','/admin/vocabulary'],
    ['a-domains','layers','Lĩnh vực','/admin/domains'],
    ['a-import','upload','Nhập dữ liệu','/admin/import'],
    ['g','Khác'],
    ['a-learner','graduation','Giao diện học viên','/dashboard'],
  ];
  function buildNav(items, active){
    return items.map(it=>{
      if(it[0]==='g') return `<div class="nav-group">${it[1]}</div>`;
      const [id,icon,label,href,extra]=it;
      let ex='';
      if(extra){ ex = /^\d+$/.test(extra)?`<span class="count">${extra}</span>`:`<span class="tag">${extra}</span>`; }
      return `<a class="${id===active?'active':''}" ${id==='review'?'data-n-nav="review"':''}>${I(icon)}${label}${ex}</a>`;
    }).join('');
  }
  document.addEventListener('DOMContentLoaded',()=>{
    const b=document.body; const shell=b.dataset.shell;
    if(shell){
      const page=document.getElementById('page');
      const isAdmin=shell==='admin';
      const nav = buildNav(isAdmin?adminNav:learnerNav, b.dataset.active);
      const user = isAdmin ? ['QT','Quản trị viên','admin@smartvocab.vn','alt'] : ['MN','Nguyễn Minh','Học viên · B1',''];
      const topRight = isAdmin
        ? `<div class="right"><span class="pill brand">${I('shield','sm')} Vai trò: Admin</span><span class="iconbtn">${I('bell')}</span><span class="avatar sm alt">QT</span></div>`
        : `<div class="right"><span class="chip-streak" data-n-top="streak">${I('flame')} 12 ngày</span><span class="chip-xp">${I('star','sm')} 2.340 XP · Cấp 7</span><span class="iconbtn">${I('bell')}<span class="dot"></span></span><span class="avatar sm">MN</span></div>`;
      const searchPh = isAdmin ? 'Tìm người dùng, từ vựng…' : 'Tìm từ vựng, ví dụ, nghĩa…';
      const wrap=document.createElement('div'); wrap.className='shell';
      wrap.innerHTML = `<aside class="side"><div class="logo"><div class="mark">S</div><div><b>SmartVocab</b><span>${isAdmin?'Bảng quản trị':'Học từ vựng thích ứng'}</span></div></div><nav class="nav">${nav}</nav><div class="foot"><span class="avatar ${user[3]}">${user[0]}</span><div style="min-width:0"><div style="font-weight:600;font-size:13.5px">${user[1]}</div><div class="small muted">${user[2]}</div></div><span class="ic" style="margin-left:auto;color:var(--muted)">${(window.ICONS||{}).logout}</span></div></aside><div class="main"><header class="top"><div class="search">${I('search','sm')}<input placeholder="${searchPh}"><span class="kbd">Ctrl K</span></div>${topRight}</header><div class="content" id="content-slot"></div></div>`;
      page.parentNode.insertBefore(wrap,page);
      wrap.querySelector('#content-slot').appendChild(page);
      page.style.display='contents';
    }
    // shell annotations: <body data-shell-n="nav:9,search:10">
    const map={nav:'.side .nav',search:'.top .search',streak:'.top .chip-streak',xp:'.top .chip-xp',bell:'.top .iconbtn',avatar:'.top .avatar',logo:'.side .logo',user:'.side .foot',review:'[data-n-nav=review]'};
    (b.dataset.shellN||'').split(',').filter(Boolean).forEach(kv=>{const [k,v,ps]=kv.split(':');const el=document.querySelector(map[k]);if(el){el.dataset.n=v;if(ps)el.dataset.pos=ps;}});
    // icons
    document.querySelectorAll('[data-i]').forEach(el=>{ el.classList.add('ic'); el.innerHTML=(window.ICONS||{})[el.dataset.i]||''; });
    // annotate
    const params=new URLSearchParams(location.search);
    if(params.get('a')==='1'){ requestAnimationFrame(()=>setTimeout(annotate,60)); }
  });
  function annotate(){
    const els=[...document.querySelectorAll('[data-n]')];
    const placed=[];
    els.forEach(el=>{
      const r=el.getBoundingClientRect(); const sx=window.scrollX, sy=window.scrollY;
      const pad=+(el.dataset.pad||3);
      const box=document.createElement('div'); box.className='anno-box';
      Object.assign(box.style,{left:(r.left+sx-pad)+'px',top:(r.top+sy-pad)+'px',width:(r.width+pad*2)+'px',height:(r.height+pad*2)+'px'});
      if(el.dataset.nobox!=='1') document.body.appendChild(box);
      const n=document.createElement('div'); n.className='anno-n'; n.textContent=el.dataset.n;
      const pos=el.dataset.pos||'tl';
      let x=r.left+sx-pad-13, y=r.top+sy-pad-13;
      if(pos==='tr'){x=r.right+sx+pad-13;}
      if(pos==='l'){x=r.left+sx-pad-30; y=r.top+sy+r.height/2-13;}
      if(pos==='r'){x=r.right+sx+pad+4; y=r.top+sy+r.height/2-13;}
      if(pos==='in'){x=r.left+sx+4; y=r.top+sy+4;}
      if(pos==='bl'){y=r.bottom+sy+pad-13;}
      if(pos==='br'){x=r.right+sx+pad-13;y=r.bottom+sy+pad-13;}
      // nudge to avoid overlaps
      for(let k=0;k<6;k++){ if(placed.some(p=>Math.abs(p[0]-x)<26&&Math.abs(p[1]-y)<26)) x+=28; }
      x=Math.max(2,x); y=Math.max(2,y);
      placed.push([x,y]);
      n.style.left=x+'px'; n.style.top=y+'px';
      document.body.appendChild(n);
    });
  }
})();
