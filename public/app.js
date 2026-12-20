'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(name,cls='')=>`<i data-lucide="${name}" class="${cls}"></i>`;
const S={cache:new Map(),renderedKey:null,request:0,previewRequest:0,memberSort:'name',memberOrder:'asc',mobileDay:null,me:null,route:'members',tab:'members',members:[],teams:[],bookings:[],posts:[],week:'',upload:null,uploadName:'',summary:null,viewPost:null};
const slots={vocal:'보컬',guitar1:'기타1',guitar2:'기타2',bass:'베이스',drums:'드럼',keyboard:'키보드'};
const names={schedule:'합주실 예약',notice:'공지',wiki:'무붕 위키',members:'멤버·팀 관리',settings:'예약 설정',activity:'운영 기록·문의',guide:'운영진 사용법'};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const addDays=(d,n)=>{const a=new Date(d+'T12:00:00Z');a.setUTCDate(a.getUTCDate()+n);return a.toISOString().slice(0,10)};
const sunday=d=>addDays(d,-new Date(d+'T12:00:00Z').getUTCDay());
const fmt=d=>new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric'}).format(new Date(d+'T12:00:00Z'));
const postDate=value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
S.week=sunday(today());
function icons(){window.lucide?.createIcons({attrs:{'stroke-width':1.65}})}
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('visible'),3400)}
async function api(path,options={}){
  if(options.raw && options.body instanceof ArrayBuffer && options.body.byteLength>3*1024*1024){
    const bytes=options.body;
    const {token}=await api('/uploads',{method:'POST',body:{path:'/api'+path,size:bytes.byteLength}});
    for(let offset=0;offset<bytes.byteLength;offset+=1024*1024){
      await api('/uploads/'+token+'/'+(offset/(1024*1024)),{method:'PUT',raw:true,body:bytes.slice(offset,offset+1024*1024),headers:{'Content-Type':'application/octet-stream'}});
    }
    options={...options,body:undefined,headers:{...options.headers,'X-Upload-Token':token}};
  }
  const r=await fetch('/api'+path,{credentials:'same-origin',...options,headers:{'Content-Type':'application/json','X-Mooboong-Request':'1',...options.headers},body:options.body!==undefined?(options.raw?options.body:JSON.stringify(options.body)):undefined});const data=await r.json().catch(()=>({error:'서버 응답을 읽을 수 없습니다.'}));if(!r.ok){const error=new Error(typeof data.error==='string'?data.error:data.error?.message||data.message||'요청을 처리하지 못했습니다.');error.status=r.status;if(r.status>=500&&data.requestId)error.message+=' (문의 번호: '+data.requestId+')';if(r.status===401&&S.me){S.request++;S.me=null;S.upload=null;S.members=[];S.teams=[];closeModal();authScreen();toast('다시 로그인해 주세요.')}throw error}if(options.method&&options.method!=='GET')S.cache.clear();return data}
function button(text,action,cls='',ic=''){return `<button type="button" class="btn ${cls}" data-action="${action}">${ic?icon(ic):''}${text}</button>`}
function empty(title,desc,ic='folder-open',action=''){return `<div class="empty">${icon(ic)}<h3>${title}</h3><p>${desc}</p>${action}</div>`}
function field(label,name,attrs='',value='',full=false){return `<div class="field ${full?'full':''}"><label for="${name}">${label}</label><input id="${name}" name="${name}" ${attrs} value="${esc(value)}"></div>`}
function select(label,name,options,value='',full=false){return `<div class="field ${full?'full':''}"><label for="${name}">${label}</label><select id="${name}" name="${name}">${options.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(l)}</option>`).join('')}</select></div>`}
function showModal(title,body,footer='',wide=false){$('#modal-root').innerHTML=`<div class="modal-overlay"><section class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><h2 id="modal-title">${esc(title)}</h2><button class="icon-btn" data-action="close-modal" aria-label="닫기">${icon('x')}</button></header>${body}${footer}</section></div>`;icons();$('.modal input,.modal textarea,.modal select,.modal button')?.focus();document.body.style.overflow='hidden'}
function closeModal(){closeCalendarPreview();$('#modal-root').innerHTML='';document.body.style.overflow=''}
function authScreen(setup=false){S.cache.clear();S.renderedKey=null;$('#app').innerHTML=`<div class="auth-layout"><aside class="auth-art"><img class="auth-logo" src="/mooboong-logo.png" alt="무붕 크롬 로고"><div class="auth-title">무붕</div></aside><main class="auth-form"><div class="auth-box"><img class="auth-mobile-logo" src="/mooboong-logo.png" alt="무붕 로고"><h1>${setup?'운영진 계정 만들기':'무붕 로그인'}</h1><p>${setup?'첫 운영진 계정을 만들면 준비가 끝나요.<br>멤버와 팀은 엑셀로 한 번에 등록할 수 있어요.':'무붕 계정으로 로그인해 주세요.'}</p><form id="auth-form" method="post" action="/api/login" autocomplete="on" data-setup="${setup}">${field('아이디','id','required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="아이디를 입력하세요"')}${setup?field('이름','name','required autocomplete="name" placeholder="이름을 입력하세요"'):''}${setup&&S.setupTokenRequired?field('초기 설정 키','setupToken','type="password" required autocomplete="off"'):''}<div class="login-password-wrap">${field('비밀번호','password',`type="password" required autocomplete="${setup?'new-password':'current-password'}" ${setup?'minlength="4"':''} placeholder="${setup?'4자 이상으로 입력하세요':'비밀번호를 입력하세요'}"`)}<button type="button" class="btn small password-visibility" data-action="toggle-login-password" aria-controls="password" aria-pressed="false" aria-label="비밀번호 보기" title="비밀번호 보기">${icon('eye')}</button></div><div class="inline-error" id="auth-error" role="alert"></div><button class="btn primary" type="submit">${setup?'운영진 계정 만들기':'로그인'} ${icon('arrow-right')}</button></form><div class="auth-footer">${setup?'이 계정은 멤버와 팀, 예약 규칙을 관리할 수 있어요.':'처음 로그인하나요? 운영진에게 아이디를 확인해 주세요.'}</div></div></main></div>`;icons()}
function passwordScreen(){showModal('새 비밀번호를 설정해 주세요',`<p>비밀번호를 새로 설정해 주세요.<br>본인만 아는 비밀번호로 바꾸면 무붕 공간을 이용할 수 있어요.</p><form id="password-form" style="margin-top:24px">${field('현재 비밀번호','currentPassword','type="password" autocomplete="current-password" required')}${field('새 비밀번호','newPassword','type="password" autocomplete="new-password" minlength="4" required')}${field('새 비밀번호 확인','confirmPassword','type="password" autocomplete="new-password" minlength="4" required')}<button type="button" class="btn small" data-action="logout">로그아웃</button><div id="password-error" class="inline-error" role="alert"></div><div class="modal-actions"><button type="submit" class="btn primary">비밀번호 변경</button></div></form>`);if(S.me.mustChangePassword)$('.modal-header button')?.remove()}
function shell(){const admin=!!S.me.admin;$('#app').innerHTML=`<div class="shell"><a class="skip-link" href="#main" data-action="skip-to-content">본문으로 건너뛰기</a><aside class="sidebar" id="site-menu"><button class="mobile-close" data-action="toggle-nav" aria-label="메뉴 닫기">${icon('x')}</button><a class="brand" href="#schedule"><div class="brand-logo"><img src="/mooboong-logo.png" alt="무붕 로고"></div><span class="brand-name">무붕<small>밴드 동아리</small></span></a>${[['schedule','calendar-days'],['notice','megaphone']].map(([r,i])=>`<a class="nav-item ${S.route===r?'active':''}" href="#${r}" ${S.route===r?'aria-current="page"':''}>${icon(i)}${names[r]}</a>`).join('')}${admin?`<div class="nav-label">운영진 메뉴</div>${[['members','users'],['settings','sliders-horizontal'],['guide','notebook-tabs'],['activity','history']].map(([r,i])=>`<a class="nav-item ${S.route===r?'active':''}" href="#${r}" ${S.route===r?'aria-current="page"':''}>${icon(i)}${names[r]}</a>`).join('')}`:''}<div class="sidebar-bottom">${button('내 정보 · 비밀번호','my-profile','profile-link','user-round')}${button('문의 · 오류 제보','feedback','profile-link','message-circle')}<div class="profile"><div class="avatar">${esc(S.me.name?.slice(0,1))}</div><div><div class="name">${esc(S.me.name)}</div><small>${admin?'운영진':'무붕 멤버'}</small></div><button data-action="logout" aria-label="로그아웃" title="로그아웃">${icon('log-out')}</button></div></div></aside><div class="workspace"><header class="topbar"><div class="crumb"><button class="icon-btn mobile-toggle" data-action="toggle-nav" aria-label="메뉴 열기" aria-controls="site-menu" aria-expanded="false">${icon('menu')}</button><img class="mobile-logo" src="/mooboong-logo.png" alt="무붕 로고"><span>무붕</span>${icon('chevron-right')}<strong>${names[S.route]}</strong></div><div class="top-meta"><span>${today().replaceAll('-','. ')}</span><span class="tag ${admin?'orange':''}">${admin?'운영진 공간':'멤버 공간'}</span><button type="button" class="icon-btn" data-action="reload" aria-label="최신 정보 새로고침" title="최신 정보 새로고침">${icon('refresh-cw')}</button><button type="button" class="btn small top-logout" data-action="logout">${icon('log-out')}로그아웃</button></div></header><div class="route-sync" id="route-sync" role="status" hidden>최신 내용 확인 중</div><main class="content" id="main" tabindex="-1"><div class="skeleton" role="status">화면을 준비하고 있어요…</div></main></div></div>`;icons()}
function pageHead(title,desc,actions=''){return `<div class="page-head"><div><h1>${title}</h1>${desc?'<p>'+desc+'</p>':''}</div>${actions?`<div class="head-actions">${actions}</div>`:''}</div>`}
function stat(label,value,unit,ic,accent=false){return `<div class="stat"><div><div class="stat-label">${label}</div><div class="stat-value">${value}<span>${unit}</span></div></div><div class="stat-icon ${accent?'accent':''}">${icon(ic)}</div></div>`}
function renderRoute(route,data){Object.assign(S,data);if(route==='members')renderMembers();else if(route==='schedule')renderSchedule();else if(route==='activity')renderActivity();else if(route==='guide')renderGuide();else if(route==='settings')renderSettings();else renderPosts()}
async function navigate(initial=null){
  if(!S.me)return;
  const request=++S.request;
  let route=location.hash.slice(1).split('/')[0]||(S.me.admin?'members':'schedule');
  if(!names[route]||(!S.me.admin&&['members','settings','guide','activity'].includes(route)))route='schedule';
  if(route==='wiki')route='notice';
  const week=S.week,key=route==='schedule'?route+':'+week:route;
  const same=S.renderedKey===key&&!!$('#main');
  S.route=route;S.viewPost=null;
  if(!same && !(route==='schedule'&&S.renderedKey?.startsWith('schedule:')&&$('#main')))shell();
  if(S.me.mustChangePassword){$('#main').innerHTML='<div class="panel skeleton">비밀번호를 변경하면 무붕 공간을 이용할 수 있어요.</div>';return}
  const cached=S.cache.get(key);
  if(cached&&!same){renderRoute(route,cached);S.renderedKey=key}
  const visible=same||!!cached;
  const indicator=setTimeout(()=>{if(request===S.request&&$('#route-sync'))$('#route-sync').hidden=false},350);
  try{
    let data;
    if(initial?.key===key)data=initial.data;
    else if(route==='members')data=await api('/directory');
    else if(route==='schedule'){const b=await api('/schedule?week='+week);data={bookingData:b,bookings:b.bookings,teams:b.teams}}
    else if(route==='activity')data={entries:(await api('/activity?filter='+(S.activityFilter||'all'))).entries};
    else if(route==='guide')data={guideSections:(await api('/admin-guide')).sections};
    else if(route==='settings')data={settings:(await api('/settings')).settings};
    else data={posts:(await api('/posts')).posts};
    if(!S.me||request!==S.request)return;
    // Keep only a small in-memory history; it is cleared on logout and mutations.
    S.cache.delete(key);S.cache.set(key,data);if(S.cache.size>12)S.cache.delete(S.cache.keys().next().value);
    if(cached&&S.renderedKey===key&&JSON.stringify(cached)===JSON.stringify(data)){Object.assign(S,data);return;}
    const search=route==='members'&&same?$('#member-search')?.value:undefined;
    renderRoute(route,data);S.renderedKey=key;
    if(search&&$('#member-search')){$('#member-search').value=search;refreshMemberTable()}
  }catch(e){
    if(!S.me||request!==S.request)return;
    if(visible)toast('최신 정보를 가져오지 못했습니다. 상단 새로고침을 눌러 주세요.');
    else $('#main').innerHTML=`<div class="panel page-error">${esc(e.message)}<br><br>${button('다시 불러오기','reload','','rotate-cw')}</div>`;
  }finally{clearTimeout(indicator);if(request===S.request&&$('#route-sync'))$('#route-sync').hidden=true}
}

function calendarWide(){try{return localStorage.getItem('mooboong-calendar-wide')==='true'}catch{return false}}
function renderMembers(){const adminCount=S.members.filter(m=>m.admin).length;$('#main').innerHTML=pageHead('함께 만드는 무붕','멤버와 팀 정보를 한곳에서 관리하세요.',`<a class="btn" href="/templates/mooboong-import.xlsx" download>${icon('download')}엑셀 양식</a>${button('전체 멤버 내려받기','export-members','','file-spreadsheet')}`)+`<section class="panel"><nav class="tabs" aria-label="관리 화면"><button class="tab ${S.tab==='members'?'active':''}" data-action="members-tab">멤버 목록 <span class="count">${S.members.length}</span></button><button class="tab ${S.tab==='teams'?'active':''}" data-action="teams-tab">팀 목록 <span class="count">${S.teams.length}</span></button><button class="tab ${S.tab==='import'?'active':''}" data-action="import-tab">${icon('upload')}엑셀 일괄 등록</button></nav><div class="panel-body" id="member-body">${S.tab==='import'?importContent():S.tab==='members'?membersContent():teamsContent()}</div></section><div class="helper-foot">${icon('lock-keyhole')}멤버의 연락처와 등록 정보는 운영진에게만 표시됩니다.</div>`;icons();bindDropzone()}
function membersContent(){return `<div class="toolbar"><div class="search">${icon('search')}<input id="member-search" aria-label="멤버 검색" placeholder="이름, 아이디, 기수, 세션, 팀 검색"></div><div class="sort-controls"><select id="member-sort" aria-label="멤버 정렬 기준">${[['name','이름순'],['generation','기수순'],['session','세션순']].map(([v,l])=>`<option value="${v}" ${S.memberSort===v?'selected':''}>${l}</option>`).join('')}</select><select id="member-order" aria-label="정렬 방향"><option value="asc" ${S.memberOrder==='asc'?'selected':''}>오름차순</option><option value="desc" ${S.memberOrder==='desc'?'selected':''}>내림차순</option></select></div></div><div id="members-table">${memberTable(sortedMembers(S.members))}</div>`}
function memberTable(list){return list.length?`<div class="table-scroll"><table><thead><tr><th>멤버</th><th>세션</th><th>기수</th><th>소속 팀</th><th>전화번호</th><th>권한</th><th>정보 · 비밀번호 관리</th></tr></thead><tbody>${list.map(m=>`<tr><td><div class="member-cell"><span class="avatar">${esc(m.name.slice(0,1))}</span><div><strong>${esc(m.name)}</strong><small>${esc(m.id)}</small></div></div></td><td>${esc(m.session)||'—'}</td><td>${esc(m.generation)||'—'}</td><td>${m.teams?.map(t=>esc(t.name)).join(', ')||'—'}</td><td>${esc(m.phone)||'—'}</td><td><span class="tag ${m.admin?'orange':''}">${m.superAdmin?'최고 관리자':m.admin?'운영진':'멤버'}</span></td><td><div class="password-actions"><button class="btn small" data-action="edit-member" data-id="${esc(m.id)}">정보 수정</button><span class="tag ${m.mustChangePassword?'orange':''}">${m.mustChangePassword?'변경 필요':'설정 완료'}</span><button type="button" class="btn small" data-action="member-password" data-id="${esc(m.id)}">${m.id===S.me.id?'내 비밀번호 변경':'재설정'}</button></div></td></tr>`).join('')}</tbody></table></div>`:empty('등록된 멤버가 없어요','엑셀에 멤버 정보를 입력하고 한 번에 등록해 보세요.','users',button('엑셀 등록하기','import-tab','primary','upload'))}
function temporaryPassword(){const bytes=crypto.getRandomValues(new Uint8Array(18));return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')}
function memberPasswordModal(id){
  const member=S.members.find(m=>m.id===id);if(!member)return;
  if(id===S.me.id){passwordScreen();return}
  showModal('멤버 비밀번호 재설정',`<p><strong>${esc(member.name)}</strong> · ${esc(member.id)}</p><p class="password-help">현재 비밀번호는 조회할 수 없습니다. 새 임시 비밀번호를 멤버에게 전달해 주세요. 저장하면 기존 로그인은 해제되고, 다음 로그인 시 비밀번호 변경이 필요합니다.</p><form id="member-password-form" data-id="${esc(id)}">${field('새 임시 비밀번호','newPassword','type="password" required minlength="4" maxlength="128" autocomplete="off"',temporaryPassword())}<div class="password-tools">${button('보기','toggle-temp-password','small','eye')}${button('자동 생성','generate-temp-password','small','refresh-cw')}${button('복사','copy-temp-password','small','copy')}</div>${field('운영진 본인의 현재 비밀번호','operatorPassword','type="password" required maxlength="128" autocomplete="current-password"')}<div class="inline-error" role="alert"></div><div class="modal-actions">${button('취소','close-modal')}<button type="submit" class="btn primary">임시 비밀번호 저장</button></div></form>`);
}
function teamsContent(){return S.teams.length?`<div class="section-title"><div><h2>무붕의 팀</h2><p>파트별 멤버와 공석을 확인하세요.</p></div>${button('팀 추가','new-team','primary','plus')}<span class="tag">${S.teams.length}팀</span></div><div class="team-grid">${[...S.teams].sort((a,b)=>a.name.localeCompare(b.name,'ko',{numeric:true})).map(t=>`<article class="team-card"><header><h3>${esc(t.name)} <small>#${t.id}</small></h3><button class="btn small" data-action="edit-team" data-id="${t.id}">수정</button><span class="tag">${new Set((t.members||[]).map(m=>m.id)).size}명</span></header><div class="team-slots">${Object.entries(slots).map(([key,label])=>{const part=t.members?.filter(m=>m.slot===key||m.slot.startsWith(key+':'));const member=part?.length?{name:part.map(m=>m.name).join(', ')}:null;return `<div class="team-slot"><small>${label}</small><span class="${member?'':'vacant'}">${member?esc(member.name):'공석'}</span></div>`}).join('')}</div></article>`).join('')}</div>`:empty('첫 번째 팀을 등록해 주세요','보컬부터 키보드까지, 공석은 비워 두어도 괜찮아요.','audio-lines',button('팀 추가','new-team','primary','plus'))}
function importContent(){if(S.summary)return `<div class="success-panel"><div class="success-icon">${icon('check')}</div><h2>등록이 완료됐어요</h2><p>멤버와 팀 정보를 반영했습니다.</p><div class="upload-summary" style="justify-content:center">${summaryItems(S.summary)}</div>${button('멤버 목록 보기','members-tab','primary','users')} ${button('다른 파일 등록','reset-upload','','upload')}</div>`;if(S.upload)return reviewContent();return `<div class="section-title"><div><h2>엑셀 하나로, 한 번에.</h2><p>작성한 파일을 올리면 등록 전에 변경 내용을 확인할 수 있어요.</p></div></div><div class="steps"><span class="step active"><b>1</b>파일 업로드</span><span class="step-line"></span><span class="step"><b>2</b>내용 검토</span><span class="step-line"></span><span class="step"><b>3</b>등록 완료</span></div><div class="upload-grid"><label class="dropzone" id="dropzone" tabindex="0" role="button" aria-label="엑셀 파일 선택"><input class="visually-hidden" type="file" id="xlsx-file" accept=".xlsx"><span class="drop-icon">${icon('cloud-upload')}</span><h3>엑셀 파일을 여기에 놓아 주세요</h3><p>또는 아래 버튼으로 파일을 선택하세요.</p><span class="btn">파일 선택 ${icon('arrow-up-right')}</span><span class="file-note">XLSX 파일 · 최대 4MB</span></label><div class="template-card">${icon('file-spreadsheet')}<h3>처음 등록하시나요?</h3><p>무붕 전용 양식을 내려받아<br>멤버와 팀 시트를 작성해 주세요.</p><a href="/templates/mooboong-import.xlsx" class="btn" download>${icon('download')}엑셀 양식 다운로드</a></div></div><div class="info-strip">${icon('info')}<div>같은 아이디는 기존 정보를 수정합니다. 파일에 없는 멤버와 팀은 그대로 유지돼요.<br>멤버 시트의 팀 칸은 비워 두세요. 팀 시트를 등록하면 소속 팀이 자동으로 채워집니다. 한 파트에 여러 명이면 셀 안에서 줄바꿈으로 아이디를 구분하세요.<br>아이디 기본값은 이름, 신규 비밀번호 기본값은 20000000입니다.</div></div><div class="format-guide"><h3>이렇게 작성해 주세요</h3><div class="format-row"><strong>멤버 시트</strong><div>${['아이디','이름','비밀번호','세션','기수','전화번호','팀','관리자여부'].map(t=>`<code>${t}</code>`).join('')}</div></div><div class="format-row"><strong>팀 시트</strong><div>${['팀명','보컬','기타1','기타2','베이스','드럼','키보드'].map(t=>`<code>${t}</code>`).join('')}</div></div></div>`}
function summaryItems(s){return `<span>신규 멤버 <strong>${s.newMembers??0}</strong></span><span>멤버 수정 <strong>${s.updatedMembers??0}</strong></span><span>신규 팀 <strong>${s.newTeams??0}</strong></span><span>팀 수정 <strong>${s.updatedTeams??0}</strong></span>`}
function reviewContent(){const p=S.upload.preview;return `<div class="steps"><span class="step"><b>✓</b>파일 업로드</span><span class="step-line"></span><span class="step active"><b>2</b>내용 검토</span><span class="step-line"></span><span class="step"><b>3</b>등록 완료</span></div><div class="review-head"><h3>${icon('file-spreadsheet')} ${esc(S.uploadName)}</h3>${button('다른 파일 선택','reset-upload','small','rotate-ccw')}</div><div class="upload-summary">${summaryItems(p.summary)}<span>변경 없음 <strong>${(p.summary.unchangedMembers||0)+(p.summary.unchangedTeams||0)}</strong></span></div><p class="import-note">파일에 없는 멤버·팀은 삭제하지 않습니다. 변경 없음은 저장 시에도 그대로 유지됩니다.</p>${p.members.filter(m=>m.changes?.length).map(m=>`<details class="import-change"><summary>${esc(m.name)} 변경 ${m.changes.length}건</summary>${m.changes.map(c=>`<p>${esc(({name:'이름',session:'세션',generation:'기수',phone:'전화번호',admin:'운영진',password:'비밀번호'})[c.field])}: <del>${esc(c.before)||'빈칸'}</del> → <strong>${esc(c.after)||'빈칸'}</strong></p>`).join('')}</details>`).join('')}${p.errors?.length?`<div class="error-box"><strong>아래 ${p.errors.length}개 항목을 수정한 뒤 다시 업로드해 주세요.</strong><ul>${p.errors.map(e=>`<li>${esc(e.sheet)} ${e.row?e.row+'행':''}${e.column?' · '+esc(e.column):''}: ${esc(e.message)}</li>`).join('')}</ul></div>`:''}${p.warnings?.length?`<div class="info-strip" style="margin-bottom:20px">${icon('info')}<div>${p.warnings.map(w=>`${esc(w.sheet)} ${w.row?w.row+'행':''}: ${esc(w.message)}`).join('<br>')}</div></div>`:''}<div class="table-scroll"><table><thead><tr><th>구분</th><th>아이디 / 팀명</th><th>이름 / 구성</th><th>세션 · 기수</th><th>전화번호</th><th>소속 팀</th><th>권한 / 비밀번호</th></tr></thead><tbody>${p.members.map(m=>`<tr><td><span class="tag ${m.action==='create'?'green':'blue'}">${m.action==='create'?'신규 멤버':m.action==='unchanged'?'변경 없음':'멤버 수정'}</span></td><td>${esc(m.id)}</td><td>${esc(m.name)}</td><td>${esc(m.session)||'—'} · ${esc(m.generation)||'—'}</td><td>${esc(m.phone)||'—'}</td><td>${(m.teams||[]).map(esc).join(', ')||'—'}</td><td>${m.superAdmin?'최고 관리자':m.admin?'운영진':'멤버'} · ${esc(({default:'기본 비밀번호',keep:'기존 유지',set:'변경',preserve:'기존 유지'})[m.passwordAction]||m.passwordAction||'')}</td></tr>`).join('')}${p.teams.map(t=>`<tr><td><span class="tag ${t.action==='create'?'green':'blue'}">${t.action==='create'?'신규 팀':t.action==='unchanged'?'변경 없음':'팀 수정'}</span></td><td>${esc(t.name)}</td><td colspan="5">${Object.entries(slots).map(([k,l])=>`${l}: ${esc(Object.entries(t.slots||{}).filter(([s])=>s===k||s.startsWith(k+':')).map(([,id])=>id).join(', '))||'공석'}`).join(' · ')}</td></tr>`).join('')}</tbody></table></div>${p.membershipChanges?.length?`<div class="info-strip"><div><strong>소속 팀 자동 반영</strong><br>${p.membershipChanges.map(m=>`${esc(m.name)}: ${m.before.map(esc).join(', ')||'소속 없음'} → ${m.after.map(esc).join(', ')||'소속 없음'}`).join('<br>')}</div></div>`:''}<div class="review-actions">${button('취소','reset-upload')}${button('일괄 등록','commit-upload','primary','check').replace('<button','<button '+(!p.valid?'disabled':''))}</div>`}
function bindDropzone(){const z=$('#dropzone');if(!z)return;z.addEventListener('dragover',e=>{e.preventDefault();z.classList.add('dragover')});z.addEventListener('dragleave',()=>z.classList.remove('dragover'));z.addEventListener('drop',e=>{e.preventDefault();z.classList.remove('dragover');if(e.dataTransfer.files[0])uploadFile(e.dataTransfer.files[0])});z.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();$('#xlsx-file').click()}})}
async function uploadFile(file){if(!file.name.toLowerCase().endsWith('.xlsx'))return toast('XLSX 형식의 엑셀 파일을 선택해 주세요.');if(file.size>4*1024*1024)return toast('4MB 이하의 파일을 선택해 주세요.');$('#member-body').innerHTML=`<div class="skeleton">${icon('file-spreadsheet')}<p style="margin-top:16px">파일의 멤버와 팀 정보를 검토하고 있어요.</p></div>`;icons();try{const result=await api('/import/file',{method:'POST',body:await file.arrayBuffer(),raw:true,headers:{'Content-Type':'application/octet-stream','X-Filename':encodeURIComponent(file.name)}});S.upload=result;S.uploadName=file.name;S.summary=null;renderMembers()}catch(e){S.upload=null;renderMembers();toast(e.message)}}
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
function bookingDetail(id){const b=S.bookings.find(x=>String(x.id)===String(id));if(!b)return;if(b.type==='event'){eventDetail(b);return}showModal(b.type==='team'?'팀 합주 예약':'개인 연습 예약',`<dl class="details-list"><dt>예약자</dt><dd>${esc(b.reservationName||b.createdByName||b.memberName)}</dd>${b.memberId!==b.createdBy?`<dt>이용 멤버</dt><dd>${esc(b.memberName)}</dd>`:''}${b.type==='team'?`<dt>팀</dt><dd>${esc(b.teamName)}</dd>`:''}${S.me.admin?`<dt>최초 등록자</dt><dd>${esc(b.createdByName||b.memberName)}</dd>`:''}<dt>날짜</dt><dd>${b.date}</dd><dt>시간</dt><dd>${b.start} – ${b.end}</dd></dl>${b.cancelReason?`<p class="info-strip">${esc(b.cancelReason)} 운영진에게 문의해 주세요.</p>`:''}`,`<div class="modal-actions">${b.canCancel?`<button class="btn danger" data-action="cancel-booking" data-id="${b.id}">${b.seriesId?'이 날짜만 취소':'예약 취소'}</button>`:''}${b.seriesId&&(b.canCancel||S.me.admin)?`<button class="btn danger" data-action="cancel-series" data-id="${b.id}">반복 예약 전체 취소</button>`:''}${S.me.admin?`<button class="btn" data-action="rename-booking" data-id="${b.id}">예약자 이름 변경</button><button class="btn" data-action="transfer-booking" data-id="${b.id}">예약 명의 변경</button>`:''}${button('닫기','close-modal')}</div>`)}

async function downloadMembers(el){
  el.disabled=true;
  try{
    const response=await fetch('/api/members/export?'+new URLSearchParams({sort:S.memberSort,order:S.memberOrder}),{credentials:'same-origin',cache:'no-store'});
    if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(error.error||'엑셀 다운로드에 실패했습니다.')}
    const blob=await response.blob();if(!S.me?.admin)return;
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`mooboong-members-${today()}.xlsx`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
    toast('전체 멤버·팀 엑셀을 내려받았습니다. 비밀번호 칸은 비워 두었습니다.');
  }finally{el.disabled=false}
}
function eventDetail(event){
  showModal('커스텀 일정',`<div class="event-heading"><span class="tag event">합주실 사용 제한</span><h3>${esc(event.title)}</h3></div><dl class="details-list"><dt>날짜</dt><dd>${event.date}</dd><dt>시간</dt><dd>${event.start} – ${event.end}</dd><dt>등록자</dt><dd>${esc(event.createdByName)}</dd></dl>${event.description?`<div class="event-description">${linkedText(event.description)}</div>`:''}<p class="event-help">이 시간에는 개인 연습·팀 합주를 예약할 수 없어요.</p>`,`<div class="modal-actions">${S.me.admin?`<button class="btn" data-action="edit-event" data-id="${event.id}">${icon('pencil')}수정</button><button class="btn danger" data-action="delete-event" data-id="${event.eventId}">일정 삭제</button>${event.seriesId?`<button class="btn" data-action="edit-event-series" data-id="${event.id}">반복 일정 전체 수정</button><button class="btn danger" data-action="delete-event-series" data-id="${event.eventId}">반복 일정 전체 삭제</button>`:''}`:''}${button('닫기','close-modal')}</div>`);
}
function eventModal(event=null){
  if(!S.me?.admin)return;
  const date=event?.date||(S.week>today()?S.week:today());
  const options=Array.from({length:33},(_,i)=>{const mins=480+i*30,t=String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');return [t,t]});
  showModal(event?'커스텀 일정 수정':'커스텀 일정 추가',`<form id="event-form" data-id="${event?.eventId||''}">${button('선택한 주의 전체 시간표','show-calendar-preview','calendar-preview-button','calendar-days')}<div class="form-grid">${field('일정 제목','title','required maxlength="100" placeholder="예: 합주실 대청소, 신입 부원 면접"',event?.title||'',true)}${field('날짜','event-date',`type="date" required min="${today()}" max="${addDays(today(),366)}"`,date,true)}${select('시작 시간','start',options.slice(0,-1),event?.start||'18:00')}${select('종료 시간','end',options.slice(1),event?.end||'20:00')}${!event?`<div class="field full"><label class="check-field"><input type="checkbox" id="event-repeat">같은 요일·시간으로 매주 반복</label><div id="event-repeat-fields" hidden><label for="event-repeat-until">마지막 일정 날짜 (해당 날짜 포함)</label><input id="event-repeat-until" name="repeatUntil" type="date" min="${date}" max="${addDays(today(),366)}" disabled><label class="check-field"><input type="checkbox" name="skipConflicts">겹치는 날짜는 제외하고 등록</label><small>제목·설명 수정과 삭제는 날짜별 또는 반복 묶음 전체로 가능합니다.</small></div></div>`:''}<div class="field full"><label for="description">설명 (선택)</label><textarea id="description" name="description" maxlength="2000" placeholder="준비물이나 안내할 내용을 입력해 주세요.">${esc(event?.description||'')}</textarea></div></div><div class="info-strip">${icon('info')}운영진만 관리할 수 있어요. 해당 시간의 예약을 막으며 개인·팀 연습 한도에는 포함되지 않습니다. 08:00–24:00 전체를 선택하면 하루를 비워둘 수 있어요.</div><div class="inline-error" role="alert"></div><div class="modal-actions">${button('취소','close-modal')}<button class="btn primary" type="submit">${event?'변경 저장':'일정 추가'}</button></div></form>`,'',true);
}
function renderPosts(){$('#main').innerHTML=pageHead('공지','동아리 소식과 합주실 장비 안내',S.me.admin?button('Markdown 가져오기','markdown-import','','file-up')+button('노션 가져오기','notion-import','','file-up')+button('공지 작성','new-post','primary','plus'):'')+`<div class="toolbar"><div class="search">${icon('search')}<input id="post-search" aria-label="공지 검색" placeholder="제목이나 내용을 검색하세요"></div><span class="post-count">전체 ${S.posts.length}개</span></div><div id="post-list">${postCards(S.posts)}</div>`;icons()}

function postCards(posts){
  if(!posts.length)return `<section class="panel">${empty('등록된 공지가 없어요','새 공지가 올라오면 여기서 확인할 수 있어요.','megaphone',S.me.admin?button('공지 작성','new-post','primary','plus'):'')}</section>`;
  const sorted=[...posts].sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.id-a.id);
  return `<div class="posts-grid">${sorted.map(post=>`
    <button type="button" class="post-card" data-action="read-post" data-id="${post.id}">
      <span class="post-category ${post.pinned?'is-pinned':''}">${post.pinned?icon('pin'):''}${esc(post.category||'일반')}</span>
      <span class="post-title">${esc(post.title)}</span>
      <time class="post-date">${postDate(post.updatedAt||post.createdAt)}</time>
      ${icon('chevron-right','post-arrow')}
    </button>`).join('')}</div>`;
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!S.me?.mustChangePassword){if($('#calendar-popup'))closeCalendarPreview();else closeModal()}if(e.key==='Tab'&&$('.modal')){const focusable=$$('button:not([disabled]),input:not([disabled]),select,textarea,a[href]',$('#calendar-popup .modal')||$('.modal')).filter(el=>el.offsetParent!==null);if(!focusable.length)return;const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
window.addEventListener('hashchange',()=>{if(S.me&&!S.me.mustChangePassword)navigate()});
async function boot(){const bootRequest=S.request;try{const startup=window.mooboongStartup;window.mooboongStartup=null;const route=location.hash.slice(1).split('/')[0];const prefetched=startup&&startup.route===route&&startup.week===S.week?await startup.promise:null;const result=prefetched||await api('/bootstrap?'+new URLSearchParams({route,week:S.week}));if(bootRequest!==S.request)return;S.setupTokenRequired=result.setupTokenRequired;if(result.setupRequired){authScreen(true);return}S.me=result.member;if(!S.me){if(!$('#auth-form'))authScreen();else icons();return}await navigate(result.initial);if(S.me.mustChangePassword||S.me.must_change_password)passwordScreen()}catch(e){$('#app').innerHTML=`<div class="loading-screen" style="font-size:20px">연결을 확인해 주세요<span>${esc(e.message)}</span><button class="btn" data-action="reload-page" style="margin-top:20px">다시 시도</button></div>`}}
boot();

matchMedia('(max-width:700px)').addEventListener('change',()=>{if(S.me&&S.route==='schedule'&&S.bookingData)renderSchedule()});

function sortedMembers(list){return [...list].sort((a,b)=>{const key=S.memberSort||'name',order=S.memberOrder==='desc'?-1:1;return order*(String(a[key]||'').localeCompare(String(b[key]||''),'ko',{numeric:true})||a.name.localeCompare(b.name,'ko')||a.id.localeCompare(b.id,'ko'))})}
function refreshMemberTable(){const q=($('#member-search')?.value||'').toLowerCase();$('#members-table').innerHTML=memberTable(sortedMembers(S.members.filter(m=>[m.name,m.id,m.generation,m.session,...(m.teams||[]).map(t=>t.name)].some(v=>String(v||'').toLowerCase().includes(q)))));icons()}
function linkedText(value){return String(value||'').split(/(https?:\/\/[^\s<>"']+)/g).map((part,i)=>{if(i%2===0)return esc(part);const url=part.replace(/[.,!?;)]+$/,'');return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>${esc(part.slice(url.length))}`}).join('')}
function weeklyGrid(bookings,week,preview=false){const colorFor=b=>{const key=b.type==='team'?'team:'+b.teamId:b.type==='event'?'event:'+b.title:'member:'+b.memberId;let hash=0;for(const char of key)hash=(hash*31+char.codePointAt(0))>>>0;return [12,36,78,150,180,210,245,275,310,340][hash%10]};const clock=calendarNow(),now=clock.date;return `<div class="calendar-grid ${preview?'preview-grid':''}"><div class="day-head"></div>${Array.from({length:7},(_,i)=>{const d=addDays(week,i);return `<div class="day-head ${d===now?'today':''}">${['일','월','화','수','목','금','토'][i]}<strong>${Number(d.slice(-2))}</strong></div>`}).join('')}${Array.from({length:32},(_,row)=>{const mins=480+row*30,time=String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');return `<div class="time-label">${row%2===0?time:''}</div>${Array.from({length:7},(_,day)=>{const date=addDays(week,day),bk=bookings.find(x=>x.date===date&&minutes(x.start)<=mins&&minutes(x.end)>mins),starts=bk?.start===time,past=date<clock.date||(date===clock.date&&mins<=clock.minute);return `<button type="button" class="time-cell ${bk?'occupied':''} ${past?'past-slot':''}" data-action="${preview?'pick-preview-slot':'calendar-slot'}" data-date="${date}" data-time="${time}" ${bk&&!preview?`data-booking="${bk.id}"`:''} ${(bk&&preview)||(past&&!bk)?'disabled':''} aria-label="${date} ${time} ${bk?esc(bk.title||bk.teamName||bk.memberName)+' 예약됨':past?'지난 시간 · 예약 불가':'예약 가능'}">${starts?`<span class="booking-block ${(minutes(bk.end)-minutes(bk.start))===30?'compact':''}" style="--booking-hue:${colorFor(bk)};height:${(minutes(bk.end)-minutes(bk.start))/30*(preview?23:32)-4}px"><strong>${esc(bk.title||bk.teamName||bk.memberName)}</strong></span>`:''}</button>`}).join('')}`}).join('')}</div>`}
function renderSchedule(){
  const b=S.bookingData;
  const policyDate=S.week===sunday(today())?today():S.week;
  const usage=b.usage?.personalHours||0;
  const limit=clientPolicy(policyDate,'personal',S.me.id,S.me.session).hours;
  const own=S.bookings.filter(booking=>booking.memberId===S.me.id);
  const previousCalendar=$('#main-calendar');
  const previousPosition=previousCalendar?.dataset?.week===S.week?previousCalendar.scrollLeft:null;
  $('#main').innerHTML=`<section class="rehearsal-hero" aria-labelledby="rehearsal-heading">
    <div class="rehearsal-copy">
      <h1 id="rehearsal-heading">합주실 예약</h1>
      <p>08:00–24:00 <span aria-hidden="true">·</span> 30분 단위</p>
      <div class="head-actions">${button('예약하기','new-booking','primary','plus')}${S.me.admin?button('커스텀 일정','new-event','','calendar-plus'):''}</div>
    </div>
    <picture class="rehearsal-art" aria-hidden="true">
      <source media="(max-width: 700px)" srcset="/rehearsal-room-mobile.webp">
      <img src="/rehearsal-room.webp" alt="" decoding="async">
    </picture>
    </section>${policyBanner()}
    <div class="quota-strip"><div class="quota-pill"><span>내 개인 연습</span><strong>${usage}<small> / ${limit}시간</small></strong></div>${(b.usage?.teams||[]).map(t=>`<div class="quota-pill team"><span>${esc(t.teamName)} 합주</span><strong>${t.hours}<small> / ${clientPolicy(policyDate,'team',t.teamId).hours}시간</small></strong></div>`).join('')}${!(b.usage?.teams||[]).length?`<div class="quota-pill team"><span>팀 합주 한도</span><strong>${b.settings.teamWeeklyHours}<small>시간 / 주</small></strong></div>`:''}</div>
    <div class="reserve-layout"><section class="panel schedule-panel" aria-label="주간 시간표">
    <div class="calendar-tools"><div class="calendar-period"><button class="icon-btn" data-action="prev-week" aria-label="지난주">${icon('chevron-left')}</button><span class="week-range">${fmt(S.week)} – ${fmt(addDays(S.week,6))}</span><button class="icon-btn" data-action="next-week" aria-label="다음 주">${icon('chevron-right')}</button>${button('이번 주','today-week','small')}<label class="week-jump">날짜 이동<input type="date" id="week-jump" aria-label="이동할 날짜" value="${S.week}"></label></div>
    <div class="calendar-mobile-nav"><button class="icon-btn" data-action="pan-calendar" data-direction="-1" aria-label="앞쪽 날짜 보기">${icon('chevron-left')}</button><span>옆으로 밀어 날짜 보기</span><button class="icon-btn" data-action="pan-calendar" data-direction="1" aria-label="뒤쪽 날짜 보기">${icon('chevron-right')}</button></div>
    <div class="legend">${button(calendarWide()?'주간 전체 보기':'넓게 보기','zoom-calendar','small')}</div></div>
    <div class="calendar ${calendarWide()?'zoom':''}" id="main-calendar" data-week="${S.week}">${weeklyGrid(S.bookings,S.week)}</div>
    <div class="calendar-note">${b.settings.blockSameDayCancellation?'예약 당일 취소는 운영진에게 문의해 주세요.':b.settings.blockCancellationWithinFiveHours?'예약 시작 5시간 전부터는 운영진에게 취소를 요청해 주세요.':'시작 전에는 본인·소속 팀 예약을 취소할 수 있어요.'}</div></section>
    <aside class="aside-card"><h2>이번 주 내 예약 <span class="tag">${own.length}</span></h2>${own.length?own.map(x=>`<button class="mini-booking" data-booking="${x.id}"><strong>${fmt(x.date)} · ${x.start}–${x.end}</strong><span>${x.teamName?esc(x.teamName):'개인 연습'}${x.seriesId?' · 매주 반복':''}</span></button>`).join(''):'<p>예약된 시간이 없어요.<br>시간표의 빈 칸을 눌러 보세요.</p>'}<div class="info-strip">연속 최대 ${b.settings.maxContinuousHours}시간<br>${b.settings.advanceWeeks}주 앞까지 예약 가능${b.settings.recurringUntil?`<br>정기예약 마감 ${b.settings.recurringUntil}`:''}</div></aside></div>`;
  const calendar=$('#main-calendar');
  if(calendar?.dataset && matchMedia('(max-width:700px)').matches){
    const dayHeadings=$$('.day-head',calendar).slice(1);
    const todayIndex=dayHeadings.findIndex(heading=>heading.classList.contains('today'));
    const firstDay=Math.max(0,Math.min(dayHeadings.length-4,todayIndex-1));
    const columnWidth=(calendar.clientWidth-34)/4;
    calendar.scrollLeft=previousPosition??firstDay*columnWidth;
  }
  icons();
}
function closeCalendarPreview(){S.previewRequest++;$('#calendar-popup')?.remove();$('[data-action="show-calendar-preview"]')?.focus()}
function showCalendarPreview(){
  if($('#calendar-popup'))return;
  const date=($('#event-date')||$('#date'))?.value;if(!date)return;
  document.body.insertAdjacentHTML('beforeend',`<div id="calendar-popup" class="modal-overlay"><section class="modal wide" role="dialog" aria-modal="true" aria-labelledby="calendar-popup-title"><header class="modal-header"><h2 id="calendar-popup-title">선택한 주의 전체 시간표</h2><button class="icon-btn" data-action="close-calendar-preview" aria-label="시간표 닫기">${icon('x')}</button></header><div id="booking-week-preview" role="region" aria-label="주간 시간표">시간표를 확인하고 있어요…</div><div class="modal-actions">${button('예약 입력으로 돌아가기','close-calendar-preview')}</div></section></div>`);
  icons();$('#calendar-popup button')?.focus();updateBookingPreview(date);
}
async function updateBookingPreview(date){
  if(!$('#booking-week-preview'))return;
  const key=++S.previewRequest,week=sunday(date);
  const render=data=>{if(!$('#booking-week-preview')||key!==S.previewRequest)return;$('#booking-week-preview').innerHTML=`<div class="preview-caption">${fmt(data.week)} — ${fmt(addDays(data.week,6))} · 빈 칸을 눌러 선택</div><div class="booking-calendar">${weeklyGrid(data.bookings,data.week,true)}</div>`;icons()};
  const cached=S.cache.get('schedule:'+week)?.bookingData||(S.bookingData?.week===week?S.bookingData:null);
  if(cached)render(cached);
  try{render(await api('/bookings?week='+week))}catch(e){if($('#booking-week-preview')&&key===S.previewRequest){if(cached)toast('시간표 갱신에 실패했습니다. 예약 시 중복 여부를 다시 확인합니다.');else $('#booking-week-preview').textContent=e.message}}
}

async function bookingModal(date=today(),time='18:00'){const memberTeams=S.me.admin?S.teams:S.teams.filter(t=>t.members?.some(m=>m.id===S.me.id));let members=[];if(S.me.admin)members=[...(S.bookingData?.bookingMembers||(await api('/booking-options')).members)].sort((a,b)=>a.name.localeCompare(b.name,'ko',{numeric:true}));if(!S.me)return;const options=Array.from({length:33},(_,i)=>{let m=480+30*i,t=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');return [t,t]});showModal('합주실 예약',`<form id="booking-form">${button('선택한 주의 전체 시간표','show-calendar-preview','calendar-preview-button','calendar-days')}<div class="form-grid">${select('예약 종류','type',[['personal','개인 연습'],['team','팀 합주']],'personal',true)}${S.me.admin?`<div class="field full" id="booking-member-field"><label for="bookingMemberId">개인 연습 예약 대상</label><select id="bookingMemberId" name="memberId" required>${members.map(m=>`<option value="${esc(m.id)}" ${m.id===S.me.id?'selected':''}>${esc(m.name)} · ${esc(m.id)}${m.id===S.me.id?' (나)':''}</option>`).join('')}</select><small>선택한 멤버의 예약으로 등록되며 해당 멤버의 시간 한도를 적용합니다.</small></div>`:''}${field('날짜','date',`type="date" required min="${today()}"`,date,true)}${select('시작 시간','start',options.slice(0,-1),time)}${select('종료 시간','end',options.slice(1),options[Math.min(32,options.findIndex(([t])=>t===time)+2)]?.[0]||'24:00')}<div class="field full" id="team-field" hidden><label for="teamId">팀 선택</label><select id="teamId" name="teamId"><option value="">팀을 선택하세요</option>${memberTeams.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><label class="check-field"><input type="checkbox" id="repeat-weekly">같은 요일·시간으로 매주 반복</label><div id="repeat-end-field" hidden><label for="repeatUntil">마지막 예약 날짜 (해당 날짜 포함)</label><input id="repeatUntil" name="repeatUntil" type="date" min="${date}" max="${S.bookingData?.settings.recurringUntil||addDays(today(),366)}" disabled></div><label class="check-field"><input type="checkbox" name="skipConflicts">겹치는 날짜는 제외하고 나머지 등록</label></div></div><details class="booking-options"><summary>예약 규칙 안내</summary><div class="info-strip">${icon('info')}${S.me.admin?'운영진은 모든 멤버의 개인 연습과 모든 팀의 합주를 예약할 수 있습니다. ':''}반복 예약도 각 주의 한도를 적용합니다. 기본은 모든 날짜가 가능할 때 등록하며, 충돌 제외를 선택하면 겹치는 날짜만 건너뜁니다.</div></details><div id="booking-hint" class="booking-hint" aria-live="polite">${S.bookingData?.settings.restrictPersonalToDrumsAndKeys?'개인 연습은 드럼·키보드 세션만 예약할 수 있습니다.':''}</div><div class="inline-error" id="booking-error" role="alert"></div><div class="modal-actions">${button('취소','close-modal')}<button class="btn primary" type="submit">예약하기</button></div></form>`,'',true)}
function profileModal(){showModal('내 정보 · 아이디 변경',`<form id="profile-form"><p class="booking-hint">이름: ${esc(S.me.name)} · 이름 수정은 운영진에게 요청해 주세요.</p>${field('새 로그인 아이디','id','required maxlength="100" autocomplete="username"',S.me.id)}${field('현재 비밀번호','currentPassword','type="password" required autocomplete="current-password"')}<p class="booking-hint">예약·팀 소속·권한은 유지됩니다. 변경하면 모든 기기에서 로그아웃되며 새 아이디로 로그인해야 합니다.</p><div class="inline-error" role="alert"></div><div class="modal-actions">${button('비밀번호 변경','change-my-password')}<button type="submit" class="btn primary">아이디 변경</button></div></form>`)}

function memberEditModal(id){const m=S.members.find(m=>m.id===id);if(!m)return;if(m.superAdmin&&m.id!==S.me.id)return toast('최고 관리자 정보는 본인만 변경할 수 있습니다.');showModal('멤버 정보 수정',`<form id="member-edit-form" data-id="${esc(id)}"><p class="booking-hint">아이디 ${esc(id)}는 유지됩니다. 동명이인은 서로 다른 아이디를 사용하세요.</p><div class="form-grid">${field('이름','name','required maxlength="100"',m.name)}${field('세션','session','maxlength="100"',m.session)}${field('기수','generation','maxlength="50"',m.generation)}${field('전화번호','phone','type="tel" maxlength="40"',m.phone)}${m.superAdmin||(!S.me.superAdmin&&S.members.some(x=>x.superAdmin))?`<div class="field"><label>권한</label><p>${m.superAdmin?'최고 관리자':m.admin?'운영진':'일반 멤버'}</p><input type="hidden" name="admin" value="${m.admin?'Y':'N'}"></div>`:select('권한','admin',[['N','일반 멤버'],['Y','운영진']],m.admin?'Y':'N')}</div><p class="booking-hint">소속 팀은 팀 수정에서 변경합니다. 운영진은 전체 회원 정보를 관리할 수 있으니 권한을 확인해 주세요.</p><div class="inline-error" role="alert"></div><div class="modal-actions">${button('취소','close-modal')}<button type="submit" class="btn primary">저장</button></div></form>`)}
function teamEditModal(id=null){const t=id?S.teams.find(t=>t.id===id):{name:'',slots:{}};if(!t)return;showModal(id?'팀 정보 수정':'팀 추가',`<form id="team-edit-form" data-id="${id||''}">${field('팀 이름','name','required maxlength="100"',t.name)}<div class="form-grid">${Object.entries(slots).map(([key,label])=>`<div class="field"><label for="${key}">${label}</label><textarea id="${key}" name="${key}" rows="2" placeholder="아이디를 한 줄에 한 명씩, 빈칸은 공석">${esc(t.slots[key]||'')}</textarea></div>`).join('')}</div><p class="booking-hint">각 파트에 아이디를 한 줄에 한 명씩 입력하면 8명 이상도 등록할 수 있습니다. 팀 이름을 바꿔도 기존 예약은 유지됩니다. 파트 변경은 멤버의 소속 팀에 함께 반영됩니다.</p><div class="inline-error" role="alert"></div><div class="modal-actions">${button('취소','close-modal')}<button type="submit" class="btn primary">저장</button></div></form>`,'',true)}
function bookingValidation(data){
  const settings=S.bookingData?.settings;if(!settings)return '';
  const start=minutes(data.start||''),end=minutes(data.end||''),now=new Date(),day=today();
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
  if(!data.date||!Number.isFinite(start)||!Number.isFinite(end))return '날짜와 시간을 선택해 주세요.';
  if(end<=start)return '종료 시간은 시작 시간보다 늦어야 합니다.';
  if(start<480||end>1440)return '예약은 08:00–24:00 사이에 가능합니다.';
  if(data.date<day||(data.date===day&&start<=minutes(clock)))return '이미 지난 시간은 예약할 수 없습니다.';
  if(data.date>addDays(day,settings.advanceWeeks*7))return `예약은 ${settings.advanceWeeks}주 뒤까지 가능합니다.`;
  if(data.type==='team'&&!data.teamId)return '팀을 선택해 주세요.';
  if(data.repeatUntil&&(data.repeatUntil<data.date||data.repeatUntil>addDays(day,366)||(settings.recurringUntil&&data.repeatUntil>settings.recurringUntil)))return '반복 종료일과 운영진이 정한 마감일을 확인해 주세요.';
  const target=data.memberId||S.me.id,session=target===S.me.id?S.me.session:S.bookingData.bookingMembers?.find(m=>m.id===target)?.session;
  const policy=clientPolicy(data.date,data.type,data.type==='team'?data.teamId:target,session);if(session!==undefined&&!policy.allowed)return settings.restrictPersonalToDrumsAndKeys?'개인 연습은 드럼·키보드 세션만 예약할 수 있습니다. 특별 운영 기간의 세션 제한도 적용됩니다.':'이 기간에는 허용된 세션만 개인 연습을 예약할 수 있습니다.';
  if(end-start>policy.hours*60)return `선택한 날짜의 주간 한도 ${policy.hours}시간을 초과합니다.`;
  const week=sunday(data.date),known=S.cache.get('schedule:'+week)?.bookingData||(S.bookingData.week===week?S.bookingData:null);
  if(!known)return end-start>settings.maxContinuousHours*60?`연속 최대 ${settings.maxContinuousHours}시간입니다.`:'';
  const rows=known.bookings,own=rows.filter(b=>data.type==='team'?b.type==='team'&&b.teamId===Number(data.teamId):b.type==='personal'&&b.memberId===(data.memberId||S.me.id));
  if(!data.repeatUntil||!$('#booking-form')?.skipConflicts?.checked){if(rows.some(b=>b.date===data.date&&minutes(b.start)<end&&minutes(b.end)>start))return '선택한 시간에 이미 예약 또는 일정이 있습니다.';}
  if(data.repeatUntil&&$('#booking-form')?.skipConflicts?.checked&&rows.some(b=>b.date===data.date&&minutes(b.start)<end&&minutes(b.end)>start))return '';
  const limit=policy.hours;
  if(own.reduce((n,b)=>n+minutes(b.end)-minutes(b.start),0)+end-start>limit*60)return `이 주의 ${data.type==='team'?'팀':'개인'} 한도 ${limit}시간을 초과합니다.`;
  let low=start,high=end,changed=true;while(changed){changed=false;for(const b of own.filter(b=>b.date===data.date)){const a=minutes(b.start),z=minutes(b.end);if(z>=low&&a<=high){const l=Math.min(low,a),h=Math.max(high,z);if(l!==low||h!==high){low=l;high=h;changed=true}}}}
  return high-low>settings.maxContinuousHours*60?`이어지는 예약을 포함해 연속 최대 ${settings.maxContinuousHours}시간입니다.`:'';
}
function updateBookingHint(){const f=$('#booking-form'),hint=$('#booking-hint');if(!f||!hint)return;const error=bookingValidation(Object.fromEntries(new FormData(f)));hint.classList.toggle('error',!!error);hint.textContent=error||(S.bookingData.settings.allowMultiplePersonalPerDay?'개인 연습은 하루 여러 건 가능하며 주간·연속 한도를 적용합니다.':'개인 연습은 명의별 하루 1건입니다.');}

function readPost(id){if(!window.renderMarkdown){loadMarkdown().then(()=>{if(S.me&&S.route==='notice')readPost(id)}).catch(e=>toast(e.message));return}const p=S.posts.find(p=>String(p.id)===String(id));if(!p)return;S.viewPost=p;$('#main').innerHTML=`${button('목록으로','post-list','ghost','arrow-left')}<article class="article ${p.hasDocument||p.embedUrl?'document-article':''}" style="margin-top:20px"><span class="tag ${p.pinned?'orange':''}">${esc(p.category||'일반')}</span><h1>${esc(p.title)}</h1><div class="article-meta">${esc(p.authorName)} · ${postDate(p.updatedAt||p.createdAt)}</div>${p.sourceUrl&&!p.embedUrl?`<a class="btn source-link" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">${icon('external-link')}노션·원문 페이지 열기</a>`:''}${p.embedUrl?`<iframe class="wiki-document notion-live" src="${esc(p.embedUrl)}" title="${esc(p.title)}" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" allowfullscreen></iframe>`:p.hasDocument?`<iframe class="wiki-document" src="/api/posts/${p.id}/document" title="${esc(p.title)}" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>`:`<div class="body markdown">${window.renderMarkdown(p.body)}</div>`}${p.attachments?.length?`<div class="attachments"><h3>첨부파일</h3>${p.attachments.map(a=>`<a href="/api/attachments/${a.id}" download class="attachment">${icon('paperclip')}<span>${esc(a.name)}<small>${Math.ceil(a.size/1024)} KB</small></span>${icon('download')}</a>`).join('')}</div>`:''}${S.me.admin?button('수정','edit-post','','pencil')+button('삭제','delete-post','danger','trash-2'):''}</article>`;icons();expandImportedDocument()}
function postModal(post=null){if(!window.renderMarkdown){loadMarkdown().then(()=>{if(S.me?.admin)postModal(post)}).catch(e=>toast(e.message));return}S.viewPost=post;showModal(post?'내용 수정':S.route==='wiki'?'위키 문서 작성':'공지 작성',`<form id="post-form" data-id="${post?.id||''}"><div class="form-grid">${field('제목','title','required maxlength="150"',post?.title||'',true)}${field('분류','category','maxlength="40" placeholder="예: 운영 안내, 공연, 장비"',post?.category||'',true)}<div class="field full"><details><summary>기존 노션 연결 (선택)</summary><label for="sourceUrl">노션 공개 주소 또는 임베드 코드 (선택)</label><textarea id="sourceUrl" name="sourceUrl" maxlength="4000" placeholder="https://이름.notion.site/페이지주소 또는 Embed this page 코드">${esc(post?.sourceUrl||'')}</textarea><small>노션에서 공유 → 게시로 공개한 페이지를 입력하세요. 글 안에서 노션 화면을 보여줍니다.</small></details></div><div class="field full"><label for="markdown-file">Markdown 파일 가져오기 (.md, .markdown · UTF-8)</label><input id="markdown-file" type="file" accept=".md,.markdown,text/markdown,text/plain"><small>최대 30,000자. 파일은 편집기에만 불러오며 등록하기를 눌러야 저장됩니다. 이미지 파일은 함께 가져오지 않습니다.</small><label for="body">${post?.hasDocument?'문서 설명':'내용 (Markdown)'}</label><textarea id="body" name="body" maxlength="30000" placeholder="# 제목, **굵게**, - 목록, [링크](https://...)를 사용할 수 있습니다.">${esc(post?.body||'')}</textarea><small>제목, 표, 체크리스트, 중첩 목록, 코드, 링크를 지원합니다.</small>${button('미리보기 열기/닫기','markdown-preview','small')}<div id="markdown-preview" class="markdown markdown-preview" hidden></div></div><div class="field full"><label for="post-files">첨부파일 (파일당 10MB, 게시물당 5개)</label><input type="file" id="post-files" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.csv,.xlsx,.xls,.docx,.pptx,.zip"><small>현재 첨부 ${post?.attachments?.length||0}개 · PDF, 이미지, 문서, 엑셀, ZIP</small></div></div><label class="check-field"><input type="checkbox" name="pinned" ${post?.pinned?'checked':''}>상단에 고정하기</label><div class="inline-error" id="post-error" role="alert"></div><div class="modal-actions">${button('취소','close-modal')}<button class="btn primary" type="submit">${post?'변경 내용 저장':'등록하기'}</button></div></form>`,'',true)}
function notionModal(){S.notionFile=null;showModal('노션 페이지 가져오기',`<div class="info-strip">노션에서 ··· → 내보내기 → HTML → 파일과 이미지 포함으로 내려받은 ZIP을 올려 주세요. HTML 단일 파일도 가능합니다.</div><div class="field" style="margin-top:20px"><label for="notion-file">HTML 또는 ZIP 파일 (최대 20MB)</label><input id="notion-file" type="file" accept=".html,.htm,.zip"></div><div id="notion-page-selector"></div><p class="notion-note">가져온 시점의 본문·표·이미지를 보관합니다. 댓글, 편집 기능, 실시간 동기화는 포함되지 않습니다.</p><div class="inline-error" id="notion-error" role="alert"></div>`,`<div class="modal-actions">${button('취소','close-modal')}${button('가져오기','import-notion','primary','upload')}</div>`,true)}
async function importNotion(el){const f=S.notionFile;if(!f)throw new Error('HTML 또는 ZIP 파일을 선택해 주세요.');if(f.size>20*1024*1024)throw new Error('20MB 이하의 파일을 선택해 주세요.');el.disabled=true;try{const r=await api('/wiki/import',{method:'POST',body:await f.arrayBuffer(),raw:true,headers:{'Content-Type':'application/octet-stream','X-Entry':encodeURIComponent($('#notion-page')?.value||'')}});if(r.pages){$('#notion-page-selector').innerHTML=select('가져올 페이지 선택','notion-page',r.pages.map(p=>[p,p]),r.pages[0],true);return}closeModal();await navigate();readPost(r.id);toast('노션 문서를 가져왔습니다.')}catch(e){$('#notion-error').textContent=e.message}finally{el.disabled=false}}
function renderGuide(){ $('#main').innerHTML=pageHead('무붕 운영진 사용 설명서','처음 맡는 운영도, 다음 기수로의 인수인계도 차근차근.')+`<div class="handbook">${S.guideSections.map((s,i)=>`<section class="panel handbook-section"><span class="chapter">${String(i+1).padStart(2,'0')}</span><div><h2>${esc(s.title.slice(5))}</h2><p>${linkedText(s.body)}</p></div></section>`).join('')}</div>`;icons()}
function renderSettings(){const s=S.settings;$('#main').innerHTML=pageHead('합주실 예약 규칙','운영 시간은 08:00–24:00입니다. 한도와 취소·반복 예약 규칙을 설정하세요.')+`<section class="panel"><form class="panel-body" id="settings-form"><div class="section-title"><h2>기본 예약 규칙</h2></div><div class="settings-grid">${field('1주당 최대 개인 연습 시간','personalWeeklyHours','type="number" min="0.5" max="40" step="0.5" required',s.personalWeeklyHours)}${field('1주당 최대 팀 연습 시간','teamWeeklyHours','type="number" min="0.5" max="40" step="0.5" required',s.teamWeeklyHours)}${field('연속 예약 가능 시간','maxContinuousHours','type="number" min="0.5" max="16" step="0.5" required',s.maxContinuousHours)}${field('예약 가능한 기간 (주)','advanceWeeks','type="number" min="1" max="52" step="1" required',s.advanceWeeks)}${field('팀 정기예약 마감일 (선택)','recurringUntil','type="date"',s.recurringUntil)}</div>${specialPolicyForm(s)}<label class="check-field policy-toggle"><input type="checkbox" role="switch" name="allowMultiplePersonalPerDay" ${s.allowMultiplePersonalPerDay?'checked':''}><span><strong>개인 연습 하루 여러 건 허용</strong><small>끄면 명의별 하루 1건만 예약할 수 있습니다. 켜도 주간·연속 시간 한도는 유지됩니다.</small></span></label><label class="check-field policy-toggle"><input type="checkbox" role="switch" name="restrictPersonalToDrumsAndKeys" ${s.restrictPersonalToDrumsAndKeys?'checked':''}><span><strong>개인 연습 드럼·키보드만 허용</strong><small>켜면 등록된 세션에 드럼 또는 키보드가 있는 멤버만 개인 연습을 예약할 수 있습니다. 운영진의 대리 예약에도 해당 멤버의 세션을 검사합니다.</small></span></label><label class="check-field policy-toggle"><input type="checkbox" name="blockSameDayCancellation" ${s.blockSameDayCancellation?'checked':''}><span><strong>일반 부원의 당일 취소 제한</strong><small>켜면 한국 시간 기준 예약 당일에는 운영진만 취소할 수 있습니다.</small></span></label><label class="check-field policy-toggle"><input type="checkbox" role="switch" name="blockCancellationWithinFiveHours" ${s.blockCancellationWithinFiveHours?'checked':''}><span><strong>예약 시작 5시간 전부터 취소 제한</strong><small>켜면 예약 시작까지 5시간 이하로 남았을 때 운영진만 취소할 수 있습니다. 당일 취소 제한이 함께 켜져 있으면 두 규칙이 모두 적용됩니다.</small></span></label><div class="info-strip">${icon('info')}새 예약부터 한도·마감일을 적용합니다. 취소 정책은 기존 예약에도 적용됩니다.</div><div class="inline-error" id="settings-error" role="alert"></div><div class="review-actions"><button class="btn primary" type="submit">설정 저장</button></div></form></section>`;icons()}

document.addEventListener('click',async e=>{
  if(e.target.closest('.sidebar a') && $('.sidebar.open')){
    $('.sidebar').classList.remove('open');
    const toggle=$('.mobile-toggle');
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-label','메뉴 열기');
    toggle.focus();
  }
  const booking=e.target.closest('[data-booking]');if(booking){bookingDetail(booking.dataset.booking);return}
  const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action;
  if(a==='skip-to-content'){
    e.preventDefault();
    $('#main').focus();
    return;
  }
  try{
    if(a==='reload-page')location.reload();
    else if(a==='toggle-nav'){
      const isOpen=$('.sidebar').classList.toggle('open');
      const toggle=$('.mobile-toggle');
      toggle.setAttribute('aria-expanded',String(isOpen));
      toggle.setAttribute('aria-label',isOpen?'메뉴 닫기':'메뉴 열기');
      (isOpen?$('.mobile-close'):toggle).focus();
    }
    else if(a==='logout'){el.disabled=true;el.textContent='로그아웃 중…';S.request++;try{await api('/logout',{method:'POST'});S.me=null;S.upload=null;S.members=[];S.teams=[];S.bookings=[];S.posts=[];S.bookingData=null;S.settings=null;S.guideSections=[];closeModal();authScreen();toast('로그아웃했습니다.')}finally{el.disabled=false;if(el.isConnected)el.textContent='로그아웃'}}
    else if(a==='close-modal')closeModal();
    else if(a==='reload')navigate();
    else if(a==='activity-filter'){S.activityFilter=el.dataset.filter;S.cache.delete('activity');S.renderedKey=null;await navigate();}
    else if(['members-tab','teams-tab','import-tab'].includes(a)){S.tab=a.split('-')[0];renderMembers()}
    else if(a==='add-quota'){$('#quota-overrides').insertAdjacentHTML('beforeend',quotaOverrideForm());icons()}
    else if(a==='remove-quota')el.closest('.quota-override').remove();
    else if(a==='feedback')feedbackModal();
    else if(a==='my-profile')profileModal();
    else if(a==='change-my-password')passwordScreen();
    else if(a==='edit-member')memberEditModal(el.dataset.id);
    else if(a==='edit-team')teamEditModal(Number(el.dataset.id));
    else if(a==='member-password')memberPasswordModal(el.dataset.id);
    else if(a==='toggle-login-password'){const input=$('#password');const visible=input.type==='password';input.type=visible?'text':'password';el.innerHTML=icon(visible?'eye-off':'eye');el.setAttribute('aria-label',visible?'비밀번호 숨기기':'비밀번호 보기');el.title=visible?'비밀번호 숨기기':'비밀번호 보기';icons();el.setAttribute('aria-pressed',String(visible))}
    else if(a==='toggle-temp-password'){const input=$('#newPassword');input.type=input.type==='password'?'text':'password';el.textContent=input.type==='password'?'보기':'숨기기'}
    else if(a==='generate-temp-password'){$('#newPassword').value=temporaryPassword()}
    else if(a==='copy-temp-password'){try{await navigator.clipboard.writeText($('#newPassword').value);toast('임시 비밀번호를 복사했습니다.')}catch{$('#newPassword').type='text';$('#newPassword').select();toast('비밀번호를 선택했습니다. 직접 복사해 주세요.')}}
    else if(a==='reset-upload'){S.upload=null;S.summary=null;renderMembers()}
    else if(a==='commit-upload'){
      el.disabled=true;el.textContent='등록 중…';const result=await api('/import/commit',{method:'POST',body:{token:S.upload.token}});S.summary=result.summary||result;S.upload=null;
      if(result.reauthenticate){S.me=null;authScreen();toast('비밀번호가 변경되었습니다. 다시 로그인해 주세요.');return}
      const [m,t]=await Promise.all([api('/members'),api('/teams')]);S.members=m.members;S.teams=t.teams;if(S.route==='members')renderMembers();toast('멤버·팀과 소속 정보가 저장되었습니다.');
    }
    else if(['prev-week','next-week','today-week'].includes(a)){S.week=a==='today-week'?sunday(today()):addDays(S.week,a==='prev-week'?-7:7);await navigate()}
    else if(a==='pan-calendar'){const calendar=$('#main-calendar');calendar.scrollBy({left:Number(el.dataset.direction)*(calendar.clientWidth-34)*3/4,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
    else if(a==='zoom-calendar'){const zoom=$('#main-calendar').classList.toggle('zoom');el.textContent=zoom?'주간 전체 보기':'넓게 보기';try{localStorage.setItem('mooboong-calendar-wide',String(zoom))}catch{}}
    else if(a==='new-booking')await bookingModal(S.week>today()?S.week:today());
    else if(a==='export-members')await downloadMembers(el);
    else if(a==='new-event')eventModal();
    else if(a==='edit-event')eventModal(S.bookings.find(x=>String(x.id)===el.dataset.id));
    else if(a==='edit-event-series'){
      const event=S.bookings.find(x=>String(x.id)===el.dataset.id),r=await api('/events/'+event.eventId+'/series');
      showModal('반복 일정 전체 수정',`<form id="event-series-form" data-id="${event.eventId}"><p>${esc(r.dates[0])} ~ ${esc(r.dates.at(-1))}의 같은 반복 묶음 ${r.count}건에 적용합니다. 지난 날짜도 포함하며, 날짜·시간은 유지됩니다.</p>${field('일정 제목','title','required maxlength="100"',event.title,true)}<div class="field"><label for="series-description">설명 (선택)</label><textarea id="series-description" name="description" maxlength="2000">${esc(event.description||'')}</textarea></div><div class="inline-error" role="alert"></div><div class="modal-actions">${button('취소','close-modal')}<button class="btn primary" type="submit">전체 변경 저장</button></div></form>`);
    }
    else if(a==='delete-event-series'){const r=await api('/events/'+el.dataset.id+'/series');showModal('반복 일정 전체 삭제',`<p>${r.dates[0]} ~ ${r.dates.at(-1)}의 일정 ${r.count}건을 모두 삭제합니다. 지난 날짜도 포함합니다.</p>`,`<div class="modal-actions">${button('취소','close-modal')}<button class="btn danger" data-action="confirm-delete-event-series" data-id="${el.dataset.id}">전체 삭제</button></div>`);}
    else if(a==='confirm-delete-event-series'){el.disabled=true;try{const r=await api('/events/'+el.dataset.id+'/series',{method:'DELETE'});closeModal();await navigate();toast(`일정 ${r.count}건을 삭제했습니다.`)}finally{el.disabled=false}}
    else if(a==='delete-event')showModal('일정을 삭제할까요?','<p>이 일정이 차지하던 시간이 다시 예약 가능한 시간으로 바뀝니다.</p>',`<div class="modal-actions">${button('돌아가기','close-modal')}<button class="btn danger" data-action="confirm-delete-event" data-id="${el.dataset.id}">일정 삭제</button></div>`);
    else if(a==='confirm-delete-event'){el.disabled=true;try{await api('/events/'+el.dataset.id,{method:'DELETE'});closeModal();await navigate();toast('일정을 삭제했습니다.')}finally{el.disabled=false}}
    else if(a==='show-calendar-preview')showCalendarPreview();
    else if(a==='close-calendar-preview')closeCalendarPreview();
    else if(a==='calendar-slot'){if(slotIsPast(el.dataset.date,el.dataset.time)){refreshPastSlots();return}await bookingModal(el.dataset.date,el.dataset.time);}
    else if(a==='pick-preview-slot'){
      if(slotIsPast(el.dataset.date,el.dataset.time)){refreshPastSlots();return}
      ($('#event-date')||$('#date')).value=el.dataset.date;if($('#repeatUntil'))$('#repeatUntil').min=el.dataset.date;$('#start').value=el.dataset.time;const m=Math.min(1440,minutes(el.dataset.time)+60);$('#end').value=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');closeCalendarPreview();toast(`${fmt(el.dataset.date)} ${el.dataset.time} 선택`);
    }
    else if(a==='new-team')teamEditModal();
    else if(a==='transfer-booking')await bookingOwnerModal(Number(el.dataset.id));
    else if(a==='rename-booking'){const b=S.bookings.find(b=>String(b.id)===el.dataset.id);if(!b||!S.me.admin)return;showModal('예약자 이름 변경',`<form id="booking-name-form" data-id="${b.id}">${field('표시할 예약자 이름','reservationName','maxlength="100" placeholder="빈칸이면 최초 등록자 이름 사용"',b.displayName||'',true)}<p class="notion-note">${b.seriesId?'같은 반복 묶음의 모든 날짜(지난 날짜 포함)에 표시 이름을 적용합니다.':'이 날짜의 표시 이름만 변경합니다.'} 이용 멤버·팀, 시간 한도와 최초 등록 기록은 유지됩니다.</p><div class="inline-error" role="alert"></div><div class="modal-actions">${button('취소','close-modal')}<button class="btn primary" type="submit">변경 저장</button></div></form>`)}
    else if(a==='cancel-booking')showModal('예약을 취소할까요?','<p>선택한 날짜의 예약을 취소합니다. 정기예약의 다른 날짜는 유지됩니다.</p>',`<div class="modal-actions">${button('돌아가기','close-modal')}<button class="btn danger" data-action="confirm-cancel" data-id="${el.dataset.id}">예약 취소</button></div>`);
    else if(a==='cancel-series'){
      el.disabled=true;try{
        const series=await api('/bookings/'+el.dataset.id+'/series');
        showModal('반복 예약 전체를 취소할까요?',`<p><strong>${esc(series.bookings[0]?.teamName)}</strong>의 같은 반복 묶음 <strong>${series.count}건</strong>을 모두 취소합니다. 이미 지난 날짜도 아래 목록에 있으면 포함됩니다.</p><div class="series-cancel-list"><ul>${series.bookings.map(b=>`<li>${esc(b.date)} · ${esc(b.start)}–${esc(b.end)}</li>`).join('')}</ul></div>${series.canCancelAll?'':`<div class="inline-error" role="alert">취소할 수 없는 날짜가 포함되어 있습니다. ${esc(series.bookings.find(b=>!b.canCancel&&b.cancelReason)?.cancelReason||'')} 운영진에게 문의해 주세요.</div>`}`,`<div class="modal-actions">${button('돌아가기','close-modal')}${series.canCancelAll?`<button class="btn danger" data-action="confirm-cancel-series" data-id="${el.dataset.id}">${series.count}건 전체 취소</button>`:''}</div>`);
      }finally{el.disabled=false}
    }
    else if(a==='confirm-cancel-series'){
      el.disabled=true;try{const result=await api('/bookings/'+el.dataset.id+'/series',{method:'DELETE'});closeModal();await navigate();toast(`반복 예약 ${result.count}건을 취소했습니다.`)}finally{el.disabled=false}
    }
    else if(a==='confirm-cancel'){await api('/bookings/'+el.dataset.id,{method:'DELETE'});closeModal();await navigate();toast('예약을 취소했습니다.')}
    else if(a==='markdown-import'){await loadMarkdown();markdownArchiveModal()}
    else if(a==='import-markdown-archive')await submitMarkdownArchive(el);
    else if(a==='markdown-preview'){$('#markdown-preview').hidden=!$('#markdown-preview').hidden;updateMarkdownPreview()}
    else if(a==='new-post')postModal();else if(a==='read-post')readPost(el.dataset.id);else if(a==='post-list')renderPosts();else if(a==='edit-post')postModal(S.viewPost);
    else if(a==='delete-post')showModal('게시글을 삭제할까요?',`<p><strong>${esc(S.viewPost.title)}</strong> 글과 첨부파일이 삭제됩니다. 삭제 후 복구할 수 없습니다.</p>`,`<div class="modal-actions">${button('돌아가기','close-modal')}<button class="btn danger" data-action="confirm-delete-post" data-id="${S.viewPost.id}">게시글 삭제</button></div>`);
    else if(a==='confirm-delete-post'){el.disabled=true;try{await api('/posts/'+el.dataset.id,{method:'DELETE'});closeModal();await navigate();toast('게시글을 삭제했습니다.')}finally{el.disabled=false}}
    else if(a==='notion-import')notionModal();else if(a==='import-notion')await importNotion(el);
  }catch(err){toast(err.message);if(a==='commit-upload'&&S.me&&S.route==='members')renderMembers()}
});
document.addEventListener('change',e=>{
  if(e.target.id==='event-repeat'){const yes=e.target.checked;$('#event-repeat-fields').hidden=!yes;$('#event-repeat-until').disabled=!yes;$('#event-repeat-until').required=yes;}
  if(e.target.id==='markdown-archive-file'){S.markdownArchive=e.target.files[0];S.markdownFolder=null;$('#markdown-page-selector').innerHTML='';}
  if(e.target.id==='markdown-folder'){S.markdownFolder=[...e.target.files];S.markdownArchive=null;$('#markdown-page-selector').innerHTML='';}
  if(e.target.id==='markdown-file'&&e.target.files[0])importMarkdown(e.target.files[0]);
  if(e.target.id==='week-jump'&&e.target.value){S.week=sunday(e.target.value);navigate()}
  if(e.target.id==='xlsx-file'&&e.target.files[0])uploadFile(e.target.files[0]);
  if(e.target.id==='member-sort'){S.memberSort=e.target.value;refreshMemberTable()}
  if(e.target.id==='member-order'){S.memberOrder=e.target.value;refreshMemberTable()}
  if(e.target.id==='notion-file'){S.notionFile=e.target.files[0];$('#notion-page-selector').innerHTML=''}
  if(e.target.id==='date'&&e.target.value){updateBookingPreview(e.target.value);$('#repeatUntil').min=e.target.value}
  if(e.target.id==='event-date'&&e.target.value)updateBookingPreview(e.target.value);
  if(e.target.id==='type'&&$('#team-field')){
    const team=e.target.value==='team';$('#team-field').hidden=!team;$('#teamId').required=team;
    if($('#booking-member-field')){$('#booking-member-field').hidden=team;$('#bookingMemberId').disabled=team;$('#bookingMemberId').required=!team}
    if(!team){$('#repeat-weekly').checked=false;$('#repeat-end-field').hidden=true;$('#repeatUntil').disabled=true;$('#repeatUntil').required=false}
  }
  if(e.target.id==='repeat-weekly'){const yes=e.target.checked;$('#repeat-end-field').hidden=!yes;$('#repeatUntil').disabled=!yes;$('#repeatUntil').required=yes}
  if(e.target.closest('#booking-form'))updateBookingHint();
});
document.addEventListener('input',e=>{if(e.target.id==='body')updateMarkdownPreview();if(e.target.closest('#booking-form'))updateBookingHint();if(e.target.id==='member-search')refreshMemberTable();if(e.target.id==='post-search'){const q=e.target.value.toLowerCase();$('#post-list').innerHTML=postCards(S.posts.filter(p=>(p.title+' '+p.body).toLowerCase().includes(q)));icons()}});
document.addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,b=$('[type=submit]',f),data=Object.fromEntries(new FormData(f));if(!b)return;b.disabled=true;const form=f.getAttribute('id');
  try{
    if(form==='auth-form'){S.request++;const r=await api(f.dataset.setup==='true'?'/setup':'/login',{method:'POST',body:{...data,route:location.hash.slice(1).split('/')[0],week:S.week}});S.me=r.member;await navigate(r.initial);if(S.me.mustChangePassword)passwordScreen()}
    else if(form==='password-form'){if(data.newPassword!==data.confirmPassword)throw new Error('새 비밀번호가 서로 다릅니다.');S.me=(await api('/password',{method:'POST',body:data})).member;closeModal();await navigate();toast('새 비밀번호를 저장했습니다.')}
    else if(form==='member-password-form'){
      await api('/members/password-reset',{method:'POST',body:{...data,memberId:f.dataset.id}});
      const member=S.members.find(m=>m.id===f.dataset.id);if(member)member.mustChangePassword=true;
      const targetId=f.dataset.id,targetName=member?.name||targetId;
      showModal('임시 비밀번호를 저장했습니다',`<p><strong>${esc(targetName)}</strong> · ${esc(targetId)}</p><p class="password-help">아래 비밀번호를 해당 멤버에게 전달해 주세요. 이 창을 닫으면 다시 조회할 수 없습니다.</p>${field('저장한 임시 비밀번호','newPassword','type="password" readonly autocomplete="off"',data.newPassword)}<div class="password-tools">${button('보기','toggle-temp-password','small','eye')}${button('복사','copy-temp-password','small','copy')}</div><div class="modal-actions">${button('완료','close-modal','primary')}</div>`);
      if(S.route==='members')renderMembers();
    }
    else if(form==='feedback-form'){await api('/feedback',{method:'POST',body:data});closeModal();toast('운영진에게 문의가 등록되었습니다.');}
    else if(form==='profile-form'){const r=await api('/profile',{method:'PATCH',body:data});S.request++;S.me=null;S.members=[];S.teams=[];S.bookings=[];S.posts=[];S.bookingData=null;closeModal();authScreen();$('#id').value=r.id;toast('아이디를 변경했습니다. 새 아이디로 로그인해 주세요.');}
    else if(form==='member-edit-form'){await api('/members/update',{method:'POST',body:{...data,id:f.dataset.id,admin:data.admin==='Y'}});closeModal();await navigate();toast('멤버 정보를 저장했습니다.');}
    else if(form==='team-edit-form'){await api(f.dataset.id?'/teams/update':'/teams/create',{method:'POST',body:{id:Number(f.dataset.id),name:data.name,slots:Object.fromEntries(Object.keys(slots).map(k=>[k,data[k]]))}});closeModal();await navigate();toast('팀과 소속 정보를 저장했습니다.');}
    else if(form==='booking-form'){
      const invalid=bookingValidation(data);if(invalid)throw new Error(invalid);
      data.skipConflicts=f.skipConflicts?.checked===true;
      if(data.type==='team')data.teamId=Number(data.teamId);else{delete data.teamId;delete data.repeatUntil}
      const r=await api('/bookings',{method:'POST',body:data});closeModal();S.week=sunday(data.date);await navigate();toast(r.count>1?`${r.count}회의 정기예약을 등록했습니다.`:'예약이 완료되었습니다.');if(r.skipped?.length)showModal('정기예약 등록 결과',`<p>${r.count}건을 등록하고 겹치는 ${r.skipped.length}건을 제외했습니다.</p><ul>${r.skipped.map(x=>`<li>${esc(x.date)}: ${esc(x.reason)}</li>`).join('')}</ul>`,button('확인','close-modal','primary'));
    }
    else if(form==='event-series-form'){
      const result=await api('/events/'+f.dataset.id+'/series',{method:'PATCH',body:data});closeModal();await navigate();toast(`반복 일정 ${result.count}건의 제목·설명을 수정했습니다.`);
    }
    else if(form==='event-form'){
      data.date=data['event-date'];delete data['event-date'];
      data.skipConflicts=data.skipConflicts==='on';
      const result=await api('/events'+(f.dataset.id?'/'+f.dataset.id:''),{method:f.dataset.id?'PUT':'POST',body:data});closeModal();S.week=sunday(data.date);await navigate();toast(f.dataset.id?'일정을 수정했습니다.':`일정 ${result.count||1}건을 등록했습니다.${result.skipped?.length?' 충돌 '+result.skipped.length+'건 제외':''}`);
    }
    else if(form==='post-form'){
      const files=[...$('#post-files').files];if(files.some(x=>x.size>10*1024*1024))throw new Error('첨부파일은 각각 10MB 이하로 선택해 주세요.');if(files.length+(S.viewPost?.attachments?.length||0)>5)throw new Error('게시물당 파일은 최대 5개입니다.');
      data.kind='notice';data.pinned=f.pinned.checked;const saved=await api('/posts'+(f.dataset.id?'/'+f.dataset.id:''),{method:f.dataset.id?'PUT':'POST',body:data});f.dataset.id=saved.post.id;f._uploadedFiles??=new Set();
      for(const file of files){const key=file.name+':'+file.size+':'+file.lastModified;if(f._uploadedFiles.has(key))continue;try{await api('/posts/'+saved.post.id+'/attachments',{method:'POST',raw:true,body:await file.arrayBuffer(),headers:{'Content-Type':'application/octet-stream','X-Filename':encodeURIComponent(file.name)}});f._uploadedFiles.add(key)}catch(err){throw new Error('본문은 저장되었습니다. 첨부 실패: '+err.message)}}
      closeModal();await navigate();toast('저장되었습니다.');
    }
    else if(form==='booking-owner-form'){await api('/bookings/'+f.dataset.id+'/owner',{method:'PATCH',body:{memberId:data.memberId,teamId:data.teamId}});closeModal();await navigate();toast('예약 명의를 변경했습니다.');}
    else if(form==='booking-name-form'){await api('/bookings/'+f.dataset.id+'/name',{method:'PATCH',body:{name:data.reservationName}});closeModal();await navigate();toast('예약자 이름을 변경했습니다.');}
    else if(form==='settings-form'){
      for(const k of ['personalWeeklyHours','teamWeeklyHours','maxContinuousHours','advanceWeeks'])data[k]=Number(data[k]);
      data.specialPolicy={enabled:f.specialEnabled.checked,from:data.specialFrom,until:data.specialUntil,allowedSessions:data.specialSessions.split(/[,/·\s]+/).filter(Boolean),personalWeeklyHours:Number(data.specialPersonal),teamWeeklyHours:Number(data.specialTeam)};data.quotaOverrides=$$('.quota-override',f).map(row=>({type:$('[name=overrideType]',row).value,id:$('[name=overrideId]',row).value.trim(),from:$('[name=overrideFrom]',row).value,until:$('[name=overrideUntil]',row).value,hours:Number($('[name=overrideHours]',row).value)}));data.allowMultiplePersonalPerDay=f.allowMultiplePersonalPerDay.checked;data.restrictPersonalToDrumsAndKeys=f.restrictPersonalToDrumsAndKeys.checked;data.blockSameDayCancellation=f.blockSameDayCancellation.checked;data.blockCancellationWithinFiveHours=f.blockCancellationWithinFiveHours.checked;S.settings=(await api('/settings',{method:'PUT',body:data})).settings;toast('예약 규칙을 저장했습니다.');
    }
  }catch(err){const target=$('.inline-error',f);if(target)target.textContent=err.message;else toast(err.message)}finally{b.disabled=false}
});

window.addEventListener('pageshow',e=>{if(e.persisted&&S.me)navigate()});
setInterval(refreshPastSlots,30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.me&&!$('.modal'))navigate()});

function quotaOverrideForm(r={}){return `<div class="quota-override"><div class="form-grid">${select('대상 종류','overrideType',[['personal','멤버'],['team','팀']],r.type||'personal')}${field('멤버 아이디 또는 팀 번호','overrideId','required maxlength="100"',r.id||'')}${field('시작일','overrideFrom','type="date" required',r.from||'')}${field('종료일','overrideUntil','type="date" required',r.until||'')}${field('주간 한도 (시간)','overrideHours','type="number" min="0" max="40" step="0.5" required',r.hours??3)}</div>${button('이 한도 제거','remove-quota','small')}</div>`}
function specialPolicyForm(s){const p=s.specialPolicy||{enabled:false,from:'',until:'',allowedSessions:['드럼','키보드'],personalWeeklyHours:3,teamWeeklyHours:6};return `<section class="policy-section"><h2>기간별 특별 규칙</h2><label class="check-field"><input type="checkbox" name="specialEnabled" ${p.enabled?'checked':''}>특별 규칙 사용</label><p class="booking-hint">지정 기간의 새 예약에 적용합니다. 해당 주에 이미 예약한 시간도 주간 한도에 포함합니다. 0시간이면 새 예약이 불가합니다.</p><div class="form-grid">${field('시작일','specialFrom','type="date"',p.from)}${field('종료일','specialUntil','type="date"',p.until)}${field('개인 연습 허용 세션 (쉼표 구분, 빈칸은 전체)','specialSessions','maxlength="500"',p.allowedSessions.join(', '),true)}${field('개인 주간 한도','specialPersonal','type="number" min="0" max="40" step="0.5" required',p.personalWeeklyHours)}${field('팀 주간 한도','specialTeam','type="number" min="0" max="40" step="0.5" required',p.teamWeeklyHours)}</div></section><section class="policy-section"><h2>멤버·팀별 기간 한도</h2><p class="booking-hint">개별 한도 → 특별 규칙 → 기본 한도 순서로 적용합니다. 세션 제한은 개별 한도와 함께 적용됩니다. 팀 번호는 팀 목록에 표시됩니다.</p><div id="quota-overrides">${(s.quotaOverrides||[]).map(quotaOverrideForm).join('')}</div>${button('개별 한도 추가','add-quota','','plus')}</section>`}

function policyBanner(){const settings=S.bookingData?.settings,p=settings?.specialPolicy;const sessionNotice=settings?.restrictPersonalToDrumsAndKeys?'<div class="policy-banner">개인 연습은 드럼·키보드 세션만 예약할 수 있습니다.</div>':'';return sessionNotice+(p?.enabled?`<details class="policy-banner"><summary>특별 운영 ${esc(p.from)} ~ ${esc(p.until)}</summary><p>개인 ${p.personalWeeklyHours}시간/주 · 팀 ${p.teamWeeklyHours}시간/주 · 개인 허용 세션: ${esc(p.allowedSessions.join(', ')||'전체')}. 대상별 별도 한도가 있으면 우선 적용됩니다.</p></details>`:'')}

function feedbackModal(){showModal('문의 · 오류 제보',`<form id="feedback-form"><p class="booking-hint">어느 화면에서 무엇을 하다가 문제가 생겼는지 적어 주세요. 오류에 표시된 문의 번호가 있으면 함께 남겨 주세요. 비밀번호는 적지 마세요.</p><div class="field"><label for="feedback-message">내용</label><textarea id="feedback-message" name="message" required maxlength="2000"></textarea></div><div class="inline-error" role="alert"></div><div class="modal-actions">${button('취소','close-modal')}<button type="submit" class="btn primary">운영진에게 보내기</button></div></form>`)}
function activityDescription(e){
  const d=e.details||{};
  const booking=b=>[b.date,b.start&&b.end?`${b.start}–${b.end}`:'',b.teamName||b.memberName||(b.teamId?`팀 #${b.teamId}`:b.memberId||''),b.reservationName?`예약자: ${b.reservationName}`:'',b.bookingId||b.id?`예약 #${b.bookingId||b.id}`:''].filter(Boolean).join(' · ');
  if(e.action==='booking.cancel')return booking(d)||`예약 #${d.bookingId||'—'} 삭제 (과거 기록에는 상세 정보가 없을 수 있습니다.)`;
  if(e.action==='booking.cancel_series')return `반복 예약 ${d.count??d.bookingIds?.length??''}건 삭제\n`+(d.bookings?.map(booking).join('\n')||'과거 기록에는 날짜·시간 정보가 없을 수 있습니다.');
  if(e.action==='event.delete')return ['커스텀 일정 삭제',d.title,d.date,d.start&&d.end?`${d.start}–${d.end}`:'',d.eventId?`일정 #${d.eventId}`:''].filter(Boolean).join(' · ');
  return e.action==='feedback'?d.message:JSON.stringify(d,null,2);
}
function renderActivity(){const labels={'feedback':'부원 문의','booking.create':'예약 등록','booking.cancel':'예약 삭제','booking.cancel_series':'반복 예약 전체 삭제','event.update_series':'반복 일정 전체 수정','event.delete_series':'반복 일정 전체 삭제','event.delete':'커스텀 일정 삭제','booking.transfer':'예약 명의 변경','team.create':'팀 추가','booking.rename':'예약자 이름 변경','import':'명단 등록','team.update':'팀 수정','profile.id_change':'아이디 변경','profile.update':'이름 수정(이전 기능)','settings.update':'예약 규칙 변경','password.reset':'비밀번호 재설정','password.change':'비밀번호 변경'};const filter=S.activityFilter||'all',filtered=filter==='cancellations';$('#main').innerHTML=pageHead('운영 기록·문의','선택한 종류의 최근 100건입니다. 삭제된 예약도 기록에서 확인할 수 있습니다.')+`<div class="modal-actions"><button class="btn ${filter==='all'?'primary':''}" data-action="activity-filter" data-filter="all" aria-pressed="${filter==='all'}">전체 기록</button><button class="btn ${filtered?'primary':''}" data-action="activity-filter" data-filter="cancellations" aria-pressed="${filtered}">예약 삭제 기록</button><button class="btn ${filter==='feedback'?'primary':''}" data-action="activity-filter" data-filter="feedback" aria-pressed="${filter==='feedback'}">문의 기록</button></div><div class="handbook">${S.entries.length?S.entries.map(e=>`<details class="panel activity-entry" ${filtered?'open':''}><summary>${esc(labels[e.action]||e.action)} · ${esc(e.actor_name||'운영 시스템')}<small>${esc(new Date(e.created_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}))}</small></summary><pre>${esc(activityDescription(e))}</pre></details>`).join(''):'<p class="panel">해당 기록이 없습니다.</p>'}</div>`;icons()}

function clientPolicy(date,type,id,session=''){const settings=S.bookingData.settings,p=settings.specialPolicy,active=p?.enabled&&date>=p.from&&date<=p.until;let hours=type==='team'?settings.teamWeeklyHours:settings.personalWeeklyHours;if(active)hours=type==='team'?p.teamWeeklyHours:p.personalWeeklyHours;const match=(settings.quotaOverrides||[]).find(r=>r.type===type&&String(r.id)===String(id)&&date>=r.from&&date<=r.until);if(match)hours=match.hours;const sessions=String(session).split(/[,/·\s]+/).filter(Boolean);const allowedBySession=!settings.restrictPersonalToDrumsAndKeys||['드럼','키보드'].some(x=>sessions.includes(x));const allowedByPeriod=!active||!p.allowedSessions.length||p.allowedSessions.some(x=>sessions.includes(x));return {hours,allowed:type!=='personal'||(allowedBySession&&allowedByPeriod)}}

function updateMarkdownPreview(){const preview=$('#markdown-preview');if(preview&&!preview.hidden)preview.innerHTML=window.renderMarkdown($('#body').value)}
async function importMarkdown(file){
  const form=$('#post-form');
  try{
    if(S.viewPost?.hasDocument)throw new Error('HTML로 가져온 문서는 새 Markdown 공지로 작성해 주세요.');
    if(!/\.(md|markdown)$/i.test(file.name)||file.size>120000)throw new Error('120KB 이하의 .md 또는 .markdown 파일을 선택해 주세요.');
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()).replace(/^\uFEFF/,'');
    if(text.length>30000)throw new Error('본문은 30,000자 이하로 입력해 주세요.');
    if(form!==$('#post-form'))return;
    $('#body').value=text;
    if(!form.title.value.trim())form.title.value=(text.match(/^#\s+(.+)$/m)?.[1]||file.name.replace(/\.(md|markdown)$/i,'')).slice(0,150);
    form.sourceUrl.value='';$('#markdown-preview').hidden=false;updateMarkdownPreview();$('#post-error').textContent='';
  }catch(e){if(form===$('#post-form'))$('#post-error').textContent=e instanceof TypeError?'UTF-8로 저장한 Markdown 파일을 선택해 주세요.':e.message}
}

let markdownLoading;
function loadMarkdown(){
  if(window.renderMarkdown)return Promise.resolve();
  if(!markdownLoading)markdownLoading=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/markdown.js';script.onload=()=>{if(window.renderMarkdown)resolve();else{markdownLoading=null;script.remove();reject(new Error('Markdown을 불러오지 못했습니다. 다시 시도해 주세요.'))}};script.onerror=()=>{markdownLoading=null;script.remove();reject(new Error('Markdown을 불러오지 못했습니다. 다시 시도해 주세요.'))};document.head.appendChild(script)});
  return markdownLoading;
}

function markdownArchiveModal(){S.markdownArchive=null;S.markdownFolder=null;showModal('이미지 포함 Markdown 가져오기',`<p>Markdown 문서와 이미지 폴더를 함께 선택하거나, 폴더를 압축한 ZIP을 올려 주세요. 이미지 경로와 폴더 구조를 유지해 주세요.</p><div class="field"><label for="markdown-archive-file">ZIP 파일 (최대 20MB)</label><input id="markdown-archive-file" type="file" accept=".zip"></div><div class="field"><label for="markdown-folder">또는 폴더 선택 (총 20MB 이하)</label><input id="markdown-folder" type="file" webkitdirectory multiple></div><p>PNG·JPG·GIF·WebP 이미지를 포함한 문서로 저장됩니다. 가져온 본문은 직접 편집할 수 없으므로 수정 시 다시 가져와 주세요. 글만 작성하려면 공지 작성을 사용하세요.</p><div id="markdown-page-selector"></div><div id="markdown-archive-error" role="alert"></div>`,`<div class="modal-actions">${button('취소','close-modal')}${button('가져오기','import-markdown-archive','primary')}</div>`,true)}
async function submitMarkdownArchive(el){el.disabled=true;try{
 let bytes;
 if(S.markdownArchive){if(S.markdownArchive.size>20*1024*1024)throw new Error('20MB 이하의 ZIP을 선택해 주세요.');bytes=await S.markdownArchive.arrayBuffer()}
 else if(S.markdownFolder?.length){if(S.markdownFolder.length>1000||S.markdownFolder.reduce((n,f)=>n+f.size,0)>20*1024*1024)throw new Error('폴더는 1,000개 파일·20MB 이하로 선택해 주세요.');const entries={};for(const f of S.markdownFolder)entries[f.webkitRelativePath]=new Uint8Array(await f.arrayBuffer());bytes=window.zipMarkdownFiles(entries).buffer}
 else throw new Error('ZIP 또는 Markdown과 이미지가 들어 있는 폴더를 선택해 주세요.');
 const result=await api('/markdown/import',{method:'POST',body:bytes,raw:true,headers:{'Content-Type':'application/octet-stream','X-Entry':encodeURIComponent($('#markdown-page')?.value||'')}});
 if(result.pages){$('#markdown-page-selector').innerHTML=select('가져올 문서','markdown-page',result.pages.map(p=>[p,p]),result.pages[0],true);return}
 closeModal();await navigate();readPost(result.id);toast('이미지가 포함된 Markdown 문서를 가져왔습니다.');
 }catch(e){$('#markdown-archive-error').textContent=e.message}finally{el.disabled=false}}

function expandImportedDocument(){
 const frame=document.querySelector('iframe.wiki-document:not(.notion-live)');if(!frame)return;
 let resize,removal;
 const cleanup=()=>{resize?.disconnect();removal?.disconnect()};
 frame.addEventListener('load',()=>{
  cleanup();const doc=frame.contentDocument;if(!doc?.body)return;
  const update=()=>{
   if(!frame.isConnected){cleanup();return}
   const style=frame.contentWindow.getComputedStyle(doc.body);
   const height=Math.ceil(doc.body.getBoundingClientRect().height+(parseFloat(style.marginTop)||0)+(parseFloat(style.marginBottom)||0));
   frame.style.height=Math.max(100,height)+'px';
  };
  doc.documentElement.style.overflowY='hidden';
  frame.style.minHeight='0';frame.style.maxHeight='none';
  resize=new ResizeObserver(update);resize.observe(doc.body);
  removal=new MutationObserver(()=>{if(!frame.isConnected)cleanup()});removal.observe(document.querySelector('#main'),{childList:true,subtree:true});
  doc.addEventListener('load',update,true);update();
 });
}

async function bookingOwnerModal(id){const b=S.bookings.find(b=>b.id===id);if(!b||!S.me.admin)return;const members=S.bookingData?.bookingMembers||(await api('/booking-options')).members;
 showModal('예약 명의 변경',`<form id="booking-owner-form" data-id="${id}">${b.type==='team'?select('변경할 팀','teamId',S.teams.map(t=>[t.id,t.name]),b.teamId,true):select('변경할 이용 멤버','memberId',members.map(m=>[m.id,m.name+' · '+m.id]),b.memberId,true)}<p>선택한 날짜 한 건의 실제 이용 명의를 변경합니다. 새 명의의 하루·주간 한도를 적용하며 최초 등록자와 표시 이름은 유지됩니다. 반복 예약은 이 날짜만 반복 묶음에서 분리됩니다.</p><div class="inline-error" role="alert"></div><div class="modal-actions">${button('취소','close-modal')}<button class="btn primary" type="submit">명의 변경</button></div></form>`)}

function calendarNow(){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return {date:`${parts.year}-${parts.month}-${parts.day}`,minute:Number(parts.hour)*60+Number(parts.minute)}}
function slotIsPast(date,time,clock=calendarNow()){return date<clock.date||(date===clock.date&&minutes(time)<=clock.minute)}
function refreshPastSlots(){const clock=calendarNow();document.querySelectorAll('.time-cell[data-date][data-time]').forEach(cell=>{const past=slotIsPast(cell.dataset.date,cell.dataset.time,clock),occupied=cell.classList.contains('occupied');cell.classList.toggle('past-slot',past);cell.disabled=(occupied&&cell.dataset.action==='pick-preview-slot')||(past&&!occupied);if(!occupied)cell.setAttribute('aria-label',`${cell.dataset.date} ${cell.dataset.time} ${past?'지난 시간 · 예약 불가':'예약 가능'}`)})}
