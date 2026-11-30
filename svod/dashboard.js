"use strict";
let tabName="home", listPage=0, taskFilter="open";
const L=SvodLedger;
const walletIcons={cash:"cash",card:"card",crypto:"crypto",savings:"savings"};
const tabs={home:"Главная",wallets:"Счета",history:"История",tasks:"Задачи"};

function resetNavigation(){tabName="home";listPage=0;taskFilter="open";}
function goTab(name){
  tabName=name;listPage=0;render();
}
function shortDate(iso){
  const today=C.day();
  if(iso===today)return "Сегодня";
  if(iso===C.offsetDate(today,-1))return "Вчера";
  if(iso===C.offsetDate(today,1))return "Завтра";
  return displayDate(iso,{day:"numeric",month:"short",...(iso.slice(0,4)!==today.slice(0,4)?{year:"numeric"}:{})});
}
function sortedExpenses(rows){
  return [...rows].reverse().sort((a,b)=>b.date.localeCompare(a.date)||(b.createdAt||0)-(a.createdAt||0));
}
function sourceName(id){return L.wallets(data).find(w=>w.id===id)?.name||"Источник не указан";}
function expenseLine(row){
  const cat=catBy(row.category);
  return '<button class="entry" data-expense="'+esc(row.id)+'">'+badge(cat)+'<span class="desc"><strong>'+esc(row.name)+'</strong><small>'+esc(sourceName(row.walletId))+' · '+shortDate(row.date)+'</small></span><span class="money">−'+amount(row.cents)+' <small>AED</small></span></button>';
}
function taskLine(task,featured=false){
  const overdue=!task.done&&task.date<C.day();
  return '<div class="taskrow '+(task.done?'done':'')+'"><button class="check" data-toggle="'+esc(task.id)+'" aria-label="'+(task.done?'Вернуть: ':'Завершить: ')+esc(task.name)+'"><i>'+ (task.done?icon("check"):"")+'</i></button><button class="taskname" data-task="'+esc(task.id)+'"><small>'+ (featured?'Ближайшая задача · ':'')+(overdue?'Просрочено · ':'')+shortDate(task.date)+'</small><strong>'+esc(task.name)+'</strong></button>'+(featured?'<button class="round" data-gotasks aria-label="Все задачи">'+icon("chevron")+'</button>':'')+'</div>';
}
function fitRows(el,fallback){
  const height=el.clientHeight;
  const step=parseFloat(getComputedStyle(el).getPropertyValue("--row-height"))||55;
  return height?Math.max(1,Math.floor((height+1)/step)):fallback;
}
function renderRecent(){
  if(tabName!=="home"||$("workspace").hidden)return;
  const rows=sortedExpenses(data.expenses.filter(e=>e.date<=C.day()));
  const el=$("recentList");
  el.innerHTML=rows.slice(0,Math.min(4,fitRows(el,3))).map(expenseLine).join("")||'<p class="empty">Здесь появится твой первый расход.</p>';
}
function renderHome(){
  const wallets=L.balances(data,C.day());
  const first=L.defaultId(data);
  const sorted=[...wallets].sort((a,b)=>Number(b.id===first)-Number(a.id===first)||b.balance-a.balance);
  const total=wallets.reduce((sum,w)=>sum+w.balance,0);
  $("balanceTotal").textContent=amount(total);
  $("balanceTotal").classList.toggle("long",amount(total).length>11);
  $("allocations").innerHTML=sorted.slice(0,3).map(w=>'<button class="allocation-item" data-wallet="'+esc(w.id)+'"><span>'+icon(walletIcons[w.kind])+esc(w.name)+'</span><strong>'+amount(w.balance)+'</strong></button>').join("");
  $("allWallets").innerHTML=(wallets.length>3?'Все '+wallets.length:'Все счета')+' '+icon("chevron");
  const task=L.nextTask(data.tasks);
  $("focusTask").innerHTML=task?taskLine(task,true):'<button class="empty-task" data-newtask>'+icon("tasks")+'<span>Задач пока нет</span><b>Добавить</b></button>';
  renderRecent();
}
function walletLine(w,primary){
  return '<button class="entry" data-wallet="'+esc(w.id)+'"><span class="badge">'+icon(walletIcons[w.kind])+'</span><span class="desc"><strong>'+esc(w.name)+'</strong><small>'+L.kinds[w.kind]+(primary?' · По умолчанию':'')+'</small></span><span class="money">'+amount(w.balance)+' <small>AED</small></span></button>';
}
function renderList(){
  if(tabName==="home"||$("workspace").hidden)return;
  let rows=[],html="",action="",empty="";
  if(tabName==="wallets"){
    const wallets=L.balances(data,C.day()),def=L.defaultId(data);
    html='<div class="stat"><small>Всего на счетах</small><strong>'+amount(wallets.reduce((sum,w)=>sum+w.balance,0))+' <em>AED</em></strong></div>';
    rows=wallets.map(w=>walletLine(w,w.id===def));action="Добавить счёт";
  }else if(tabName==="history"){
    const entries=sortedExpenses(data.expenses.filter(e=>e.date.startsWith(month)));
    rows=entries.map(expenseLine);empty="За этот месяц расходов нет.";action="Расходы по категориям";
    html='<div class="stat history-stat"><div><small>Расходы за месяц</small><strong>'+amount(entries.reduce((s,e)=>s+e.cents,0))+' <em>AED</em></strong></div><label class="month-picker"><span>Период</span><input type="month" aria-label="Месяц истории" id="period" value="'+esc(month)+'"></label></div>';
  }else{
    const list=data.tasks.filter(t=>taskFilter==="day"?t.date===selected:taskFilter==="done"?t.done:!t.done)
      .sort((a,b)=>Number(a.done)-Number(b.done)||a.date.localeCompare(b.date)||(a.createdAt||0)-(b.createdAt||0));
    rows=list.map(t=>taskLine(t));empty="Задач в этом списке пока нет.";action="Добавить задачу";
    html='<div class="filters">'+[["open","Активные"],["done","Готовые"],["day",taskFilter==="day"?shortDate(selected):"По дате"]].map(([key,label])=>'<button data-filter="'+key+'" aria-pressed="'+(key===taskFilter)+'">'+label+'</button>').join("")+'</div>';
  }
  $("pageTitle").textContent=tabs[tabName];
  $("pageAction").innerHTML=icon(tabName==="history"?"chart":"plus");$("pageAction").setAttribute("aria-label",action);
  // Preserve focus on unchanged controls when the viewport resizes or data syncs.
  if($("pageTools").dataset.markup!==html){$("pageTools").innerHTML=html;$("pageTools").dataset.markup=html;}
  const capacity=fitRows($("pageRows"),5),pages=Math.max(1,Math.ceil(rows.length/capacity));
  listPage=Math.max(0,Math.min(listPage,pages-1));
  $("pageRows").innerHTML=rows.slice(listPage*capacity,(listPage+1)*capacity).join("")||'<p class="empty">'+empty+'</p>';
  $("pager").style.visibility=pages>1?"visible":"hidden";
  $("pageCount").textContent=(listPage+1)+" / "+pages;$("pagePrev").disabled=listPage===0;$("pageNext").disabled=listPage+1>=pages;
}
function render(){
  $("mode").textContent=demo?"Демо · Войти":account?.user.username||"Мой аккаунт";
  const home=tabName==="home";
  $("homePage").hidden=!home;$("listPage").hidden=home;
  for(const btn of $("navigation").querySelectorAll("[data-tab]")){
    if(btn.dataset.tab===tabName)btn.setAttribute("aria-current","page");else btn.removeAttribute("aria-current");
  }
  if(home)renderHome();else renderList();
}
function categoriesSheet(){
  const entries=data.expenses.filter(e=>e.date.startsWith(month));
  const total=entries.reduce((sum,e)=>sum+e.cents,0);
  const html=C.categories.map(c=>{
    const sum=entries.filter(e=>e.category===c.id).reduce((s,e)=>s+e.cents,0);
    return '<div class="entry static">'+badge(c)+'<span class="desc"><strong>'+c.name+'</strong><small>'+(total?Math.round(sum*100/total):0)+'% расходов</small></span><span class="money">'+amount(sum)+' <small>AED</small></span></div>';
  }).join("");
  show("По категориям",'<p class="quiet">'+displayDate(month+"-01",{month:"long",year:"numeric"})+'</p>'+html);
}
function walletEditor(id=null){
  const current=L.balances(data,C.day()).find(w=>w.id===id);
  const def=L.defaultId(data),walletId=current?.id||newId();
  const types=Object.entries(L.kinds).map(([value,label])=>'<option value="'+value+'" '+(value===(current?.kind||"card")?'selected':'')+'>'+label+'</option>').join("");
  show(current?"Редактировать счёт":"Новый счёт",'<form class="fields" id="walletForm"><label>Название<input id="walletName" maxlength="48" required placeholder="Например, основная карта" value="'+esc(current?.name||"")+'"></label><label>Тип счёта<select id="walletKind">'+types+'</select></label><label>Текущий остаток, AED<input id="walletAmount" inputmode="decimal" required value="'+(current?current.balance/100:"")+'" placeholder="0,00"></label><p class="quiet">Укажи остаток на сегодня в дирхамах. Для криптовалюты — её стоимость в AED.</p><label class="choice"><input type="checkbox" id="walletDefault" '+(walletId===def?'checked disabled':'')+'>Списывать с этого счёта по умолчанию</label>'+errorSlot+'<button class="primary">Сохранить счёт</button></form>');
  $("walletForm").onsubmit=async event=>{
    event.preventDefault();
    const name=$("walletName").value.trim(),kind=$("walletKind").value;
    const raw=$("walletAmount").value.trim().replace(/\s/g,"").replace(",",".");
    if(!name||!Object.hasOwn(L.kinds,kind)||! /^-?\d{1,12}(?:\.\d{1,2})?$/.test(raw)){report("Укажи название и остаток с точностью до двух знаков.");return;}
    const target=Math.round(Number(raw)*100),makeDefault=$("walletDefault").checked;
    const ok=await change(s=>{
      const latest=L.balances(s,C.day()).find(w=>w.id===walletId);
      const openingCents=current && target===current.balance ? latest.openingCents : target+(latest?.spent||0);
      putRow(s.wallets,{id:walletId,name,kind,openingCents});
      if(makeDefault&&L.defaultId(s)!==walletId)putRow(s.preferences,{id:"default",walletId});
    });
    if(ok){close();notify("Счёт сохранён");}
  };
}
function walletOptions(id,legacy=false){
  const selectedId=legacy&&!id?"":id||L.defaultId(data);
  const options=L.wallets(data).map(w=>'<option value="'+esc(w.id)+'" '+(w.id===selectedId?'selected':'')+'>'+esc(w.name)+(w.id===L.defaultId(data)?' · по умолчанию':'')+'</option>');
  if(legacy&&!id)options.unshift('<option value="" selected>Источник не указан</option>');
  return options.join("");
}
function bindDashboard(){
  $("navigation").onclick=e=>{const b=e.target.closest("[data-tab]");if(b)goTab(b.dataset.tab);};
  $("allWallets").onclick=()=>goTab("wallets");$("allHistory").onclick=()=>goTab("history");
  $("pageAction").onclick=()=>{if(tabName==="wallets")walletEditor();else if(tabName==="tasks")editor("task");else categoriesSheet();};
  $("pagePrev").onclick=()=>{listPage--;renderList();};$("pageNext").onclick=()=>{listPage++;renderList();};
  $("pageTools").onchange=e=>{if(e.target.id==="period"&&/^\d{4}-\d\d$/.test(e.target.value)){month=e.target.value;listPage=0;renderList();}};
  $("pageTools").onclick=e=>{const b=e.target.closest("[data-filter]");if(!b)return;if(b.dataset.filter==="day")calendar();else{taskFilter=b.dataset.filter;listPage=0;renderList();}};
  $("workspace").addEventListener("click",async e=>{
    const b=e.target.closest("button");if(!b)return;
    if(b.hasAttribute("data-wallet"))walletEditor(b.dataset.wallet);
    if(b.hasAttribute("data-expense")){const row=data.expenses.find(r=>r.id===b.dataset.expense);if(row)editor("expense",row);}
    if(b.hasAttribute("data-task")){const row=data.tasks.find(r=>r.id===b.dataset.task);if(row)editor("task",row);}
    if(b.hasAttribute("data-toggle"))await change(s=>{const row=s.tasks.find(t=>t.id===b.dataset.toggle);if(row)row.done=!row.done;});
    if(b.hasAttribute("data-gotasks"))goTab("tasks");
    if(b.hasAttribute("data-newtask"))editor("task");
  });
  const resize=()=>{if(tabName==="home")renderRecent();else renderList();};
  if(typeof ResizeObserver!=="undefined"){
    const observer=new ResizeObserver(resize);observer.observe($("pageRows"));observer.observe($("recentList"));
  }else window.addEventListener("resize",resize);
}
