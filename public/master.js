// Режим мастера. Меняет site, страницу перерисовывает paint() из app.js.
{
const PAGE={rent:'#calc',services:'#calc',service:'#calc',heroes:'#calc',slides:'.hero',albums:'#loft',reviews:'#parents',faq:'#faq',contacts:'#contacts'}
const undo=[]
let last=JSON.stringify(site),burst=0,dirty=false,editing=true,view='home',arg=null,bubble=null,paintSoon=0,typing=null,rev=0,past=[],open=false
const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'
const ICON={up:'M12 20V5m-7 7 7-7 7 7',down:'M12 4v15m-7-7 7 7 7-7',del:'M5 7h14M10 7V4h4v3m3 0-1 13H8L7 7',back:'M20 12H5m7-7-7 7 7 7',x:'M5 5l14 14M19 5 5 19',undo:'M9 7H4V2m0 5c3-4 9-5 13-2s4 9 0 13-9 3-12 0',menu:'M4 6h16M4 12h16M4 18h16',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0',hidden:'M3 3l18 18M6 7c-3 2-4 5-4 5s4 7 10 7c2 0 4-1 5-2M10 5c7-1 12 7 12 7l-2 3',go:'m9 5 7 7-7 7'}
function make(tag,props={},...kids){
 const node=document.createElement(tag)
 for(const [k,v] of Object.entries(props)){
  if(k==='html')node.innerHTML=v
  else if(k==='class')node.className=v
  else if(k.startsWith('on')||k in node)node[k]=v
  else node.setAttribute(k,v)
 }
 node.append(...kids.flat().filter(k=>k!=null&&k!==false))
 return node
}
const icon=(name,label,onclick,extra={})=>make('button',{type:'button',class:'mIcon',title:label,'aria-label':label,html:svg(ICON[name]),onclick,...extra})
const button=(text,onclick,cls='')=>make('button',{type:'button',class:'mBtn '+cls,textContent:text,onclick})
const note=text=>make('p',{class:'mNote',textContent:text})

/* Каркас */
const toast=make('div',{id:'mToast',role:'status'}),status=make('span',{id:'mStatus',role:'status'})
const panelTitle=make('h2'),body=make('div',{class:'mBody'}),back=icon('back','Назад',()=>go(view==='service'?'services':view==='album'?'albums':'home'))
const panel=make('aside',{id:'mPanel','aria-label':'Режим мастера'},make('div',{class:'mHead'},back,panelTitle,icon('x','Закрыть панель',()=>openPanel(false))),body)
const menuBtn=make('button',{type:'button',class:'mBtn',html:svg(ICON.menu)+'<span>Разделы</span>',onclick:()=>{const on=panel.hidden;if(on)go('home');else openPanel(false)}})
const modeBtn=make('button',{type:'button',class:'mBtn',onclick:()=>setEditing(!editing)})
const undoBtn=icon('undo','Отменить последнюю правку',back1)
const saveBtn=button('Сохранить',save,'mMain')
const bar=make('div',{id:'mBar'},menuBtn,modeBtn,undoBtn,status,saveBtn,make('button',{type:'button',class:'mBtn mExit','aria-label':'Выйти',html:svg(ICON.x)+'<span>Выйти</span>',onclick:leave}))
const picker=make('dialog',{id:'mPicker','aria-label':'Выбор фотографии'})
document.body.append(bar,panel,toast,picker)
let toastTimer
function say2(text){
 toast.textContent=text;toast.classList.add('on')
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('on'),5200)
}
window.masterNote=say2

/* Правки, черновик, отмена */
function refresh(){
 clearTimeout(paintSoon)
 paintSoon=0
 try{paint()}catch(e){console.error(e)}
}
function state(){
 status.textContent=dirty?'Есть несохранённые правки':'Всё на сайте'
 saveBtn.disabled=!dirty||saving
 saveBtn.textContent=saving?'Сохраняю…':'Сохранить'
 undoBtn.disabled=!undo.length
}
function settle(){
 clearTimeout(burst);burst=0
 last=JSON.stringify(site)
 store.set('draft',dirty?{rev,site:JSON.parse(last)}:null).catch(()=>say2('Браузер не даёт хранить черновик. Проверьте, что это не приватное окно.'))
}
function change(work,redraw){
 if(burst&&(redraw||document.activeElement!==typing))settle()
 typing=document.activeElement
 if(!burst){undo.push(last);if(undo.length>80)undo.shift()}
 clearTimeout(burst)
 work()
 dirty=true
 burst=setTimeout(settle,600)
 if(redraw){settle();refresh();draw()}
 else if(!paintSoon)paintSoon=setTimeout(refresh,120)
 state()
}
function back1(){
 if(burst)settle()
 if(!undo.length)return
 site=JSON.parse(undo.pop())
 dirty=true
 settle();closeBubble();refresh()
 if(view==='service'&&!service(arg))go('services',null,false);else if(view==='album'&&!site.albums[arg])go('albums',null,false);else draw()
 state()
}
const isInt=(n,min=0)=>Number.isInteger(n)&&n>=min&&n<=1000000
const okLink=u=>link(u)||site.sections.some(s=>'#'+s.id===u)||u==='#contacts'
function problem(){
 const r=site.rent
 if(!isInt(r.weekday,1)||!isInt(r.weekend,1))return ['Укажите цену аренды','rent']
 if(!isInt(r.hours,1)||r.hours>12)return ['Длительность праздника должна быть от 1 до 12 часов','rent']
 if(!isInt(r.included,1)||r.included>200||!isInt(r.max,1)||r.max>200||!isInt(r.extra))return ['Проверьте число детей и доплату','rent']
 if(r.open+r.hours*60>r.close)return ['Праздник не помещается между открытием и закрытием','rent']
 for(const x of site.services){
  if(!x.title.trim())return ['Впишите название услуги','service',x.id]
  if(!isInt(x.price,1))return ['Укажите цену услуги «'+x.title+'»','service',x.id]
  if(!x.image)return ['Добавьте фото услуги «'+x.title+'»','service',x.id]
  if(x.options.some(o=>!o.trim()))return ['Впишите название варианта в услуге «'+x.title+'»','service',x.id]
 }
 if(site.heroes.some(h=>!h.name.trim()||!h.image))return ['У героя нужны имя и фото','heroes']
 if(site.albums.some(a=>!a.title.trim()))return ['Впишите название альбома','albums']
 if(site.reviews.some(x=>!x.name.trim()||!x.text.trim()))return ['Впишите имя и текст отзыва','reviews']
 if(site.faq.some(x=>!x.q.trim()||!x.a.trim()))return ['Впишите вопрос и ответ','faq']
 if(site.faq.some(x=>x.url&&!link(x.url)))return ['Ссылка в ответе должна начинаться с https://','faq']
 const c=site.contacts
 if(!/^[78]\d{10}$/.test(c.phone.replace(/\D/g,'')))return ['Проверьте номер телефона, нужно 11 цифр','contacts']
 if([c.vk,c.map,c.reviews].some(u=>u&&!link(u))||c.links.some(x=>!x.name.trim()||!link(x.url)))return ['Ссылки должны начинаться с https://','contacts']
 if(!site.title.trim())return ['Впишите название для вкладки','look']
 for(const s of site.sections)if(s.own&&(!s.title.trim()||s.button&&!okLink(s.url)))return [s.title.trim()?'Проверьте ссылку кнопки в разделе «'+s.title+'»':'Впишите заголовок своего раздела','sections']
}
const ERRORS={400:'Сервер не принял данные. Проверьте заполненные поля.',401:'Нужно войти снова.',403:'Пароль не подошёл.',409:'На сайте уже есть правки с другого устройства.',413:'Фото слишком большое.',429:'Слишком много попыток. Подождите 15 минут.'}
async function api(path,data){
 let r
 try{r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(45000)}:{cache:'no-store',signal:AbortSignal.timeout(20000)})}
 catch{throw Object.assign(Error('Нет связи с сайтом. Правки остались в черновике, попробуйте ещё раз.'),{status:0})}
 if(!r.ok)throw Object.assign(Error(ERRORS[r.status]||'Сервер не ответил. Правки остались в черновике, попробуйте ещё раз.'),{status:r.status})
 return r.json()
}
const take=data=>{rev=data.rev;past=data.history;return complete(data.shop)}
const base64=blob=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(blob)})
// Уже отправленные фото повторно не загружаем
const sent=new Map()
let saving=false
async function save(){
 if(saving)return
 const bad=problem()
 if(bad){go(bad[1],bad[2]??null);say2(bad[0]);return}
 settle();closeBubble()
 saving=true;state()
 const was=last
 try{
  const fresh=[...new Set(was.match(/up:[a-f0-9]{24}/g)||[])]
  for(const [i,id] of fresh.entries()){
   if(sent.has(id))continue
   say2('Отправляю фото '+(i+1)+' из '+fresh.length)
   if(!photos.has(id))throw Error('Одно из фото не нашлось на этом устройстве. Добавьте его ещё раз.')
   sent.set(id,(await api('upload',{image:await base64(photos.get(id).blob)})).photo)
  }
  const swap=t=>t.replace(/up:[a-f0-9]{24}/g,id=>sent.get(id)||id)
  const shop=JSON.parse(swap(was))
  take(await api('save',{base:rev,title:'Хэппи',price:1,page:{brand:'Хэппи',theme:'blue',shop}}))
  // Пока шла отправка, мастер мог продолжить правку
  if(burst)settle()
  dirty=last!==was
  site=JSON.parse(swap(last))
  undo.forEach((t,i)=>{undo[i]=swap(t)})
  settle();refresh()
  if(!panel.hidden&&!panel.contains(document.activeElement))draw()
  sent.clear()
  say2('Сохранено. Правки уже на сайте.')
 }catch(e){
  if(e.status===400)sent.clear()
  if(e.status===401)login()
  if(e.status===409)conflict();else say2(e.message)
 }
 saving=false;state()
}
async function conflict(){
 try{
  const data=await api('editor'),theirs=complete(data.shop)
  ask('Сайт меняли с другого устройства','Можно открыть свежий вариант с сайта или оставить свой. Если оставить свой, следующая кнопка «Сохранить» заменит чужие правки.',[
   ['Открыть с сайта',()=>{take(data);change(()=>{site=theirs},true);dirty=false;settle();state()}],
   ['Оставить мой',()=>{take(data);settle();state()}]])
 }catch(e){if(e.status===401)login();else say2(e.message)}
}
const dialog=make('dialog',{id:'mAsk'})
document.body.append(dialog)
function ask(title,text,options){
 dialog.replaceChildren(make('h2',{textContent:title}),note(text),make('div',{class:'mRow'},options.map(([t,work],i)=>button(t,()=>{dialog.close();work()},i?'':'mMain'))))
 dialog.showModal()
}
/* Вход */
const loginBox=make('dialog',{id:'mLogin','aria-label':'Вход в режим мастера'})
document.body.append(loginBox)
function login(){
 if(loginBox.open)return
 const pw=make('input',{type:'password',name:'password',autocomplete:'current-password',maxLength:128,required:true}),trouble=make('p',{class:'mTrouble',role:'alert'}),enter=make('button',{type:'submit',class:'mBtn mMain mWide',textContent:'Войти'})
 const form=make('form',{},make('h2',{textContent:'Режим мастера'}),make('input',{type:'text',name:'username',value:'master',autocomplete:'username',hidden:true}),make('label',{class:'mField'},make('span',{textContent:'Пароль'}),pw),make('label',{class:'mCheck'},make('input',{type:'checkbox',onchange:e=>{pw.type=e.target.checked?'text':'password'}}),make('span',{textContent:'Показать пароль'})),trouble,enter,button('Вернуться на сайт',leave,'mWide'))
 form.onsubmit=async e=>{
  e.preventDefault()
  enter.disabled=true;trouble.textContent=''
  try{
   await api('login',{pw:pw.value.trim()})
   loginBox.close()
   if(open)say2('Вы снова вошли. Нажмите «Сохранить» ещё раз.');else await enterStudio()
  }catch(err){trouble.textContent=err.status===401?'Пароль не подошёл':err.message;if(!loginBox.open)loginBox.showModal()}
  enter.disabled=false
 }
 loginBox.replaceChildren(form)
 loginBox.oncancel=e=>{e.preventDefault();if(!open)leave();else loginBox.close()}
 loginBox.showModal();pw.focus()
}
function leave(){
 if(burst)settle()
 Promise.race([open?api('logout',{}).catch(()=>{}):0,new Promise(r=>setTimeout(r,4000))]).then(()=>{
  history.replaceState(null,'',location.pathname+location.search)
  location.reload()
 })
}
function setEditing(on){
 editing=on
 document.body.classList.toggle('mEditing',on)
 modeBtn.innerHTML=svg(ICON.eye)+'<span>'+(on?'Просмотр':'Править')+'</span>'
 modeBtn.setAttribute('aria-label',on?'Посмотреть глазами гостя':'Вернуться к правкам')
 closeBubble()
 if(!on)openPanel(false)
 for(const d of [zoom,$('#order')])if(d.open)d.close()
}
function openPanel(on){
 panel.hidden=!on
 menuBtn.setAttribute('aria-expanded',on)
}
function go(name,value=null,scroll=true){
 closeBubble()
 if(!editing)setEditing(true)
 view=name;arg=value
 openPanel(true)
 draw()
 body.scrollTop=0
 const target=scroll&&PAGE[name]&&$(PAGE[name])
 if(target&&!target.hidden&&innerWidth>740)target.scrollIntoView({block:'start'})
}
function draw(){
 const top=body.scrollTop
 const [title,build]=VIEWS[view]
 panelTitle.textContent=title
 back.hidden=view==='home'
 body.replaceChildren(...[build()].flat().filter(Boolean))
 body.scrollTop=top
}

/* Поля */
function field(label,value,set,{rows,max=600,hint,...rest}={}){
 const input=make(rows?'textarea':'input',{value:value??'',maxLength:max,...(rows?{rows}:{}),...(hint?{'aria-label':label}:{}),...rest})
 input.oninput=()=>change(()=>set(input.value))
 return make('label',{class:'mField'},make('span',{textContent:label}),input,hint&&make('small',{textContent:hint}))
}
function number(label,value,set,opt={}){
 const f=field(label,value,()=>{}, {inputMode:'numeric',max:7,...opt}),input=f.querySelector('input')
 input.oninput=()=>{
  const n=input.value.replace(/\D/g,'')
  if(n!==input.value)input.value=n
  change(()=>set(n===''?-1:Number(n)))
 }
 return f
}
function check(label,value,set){
 const input=make('input',{type:'checkbox',checked:value})
 input.onchange=()=>change(()=>set(input.checked),true)
 return make('label',{class:'mCheck'},input,make('span',{textContent:label}))
}
function select(label,options,value,set){
 const input=make('select',{'aria-label':label},options.map(([v,t])=>new Option(t,v)))
 input.value=String(value)
 input.onchange=()=>change(()=>set(input.value),true)
 return make('label',{class:'mField'},make('span',{textContent:label}),input)
}
function arrows(list,i,remove){
 const swap=j=>change(()=>{[list[i],list[j]]=[list[j],list[i]]},true)
 return make('span',{class:'mTools'},icon('up','Выше',()=>swap(i-1),{disabled:!i}),icon('down','Ниже',()=>swap(i+1),{disabled:i===list.length-1}),remove&&icon('del','Удалить',remove))
}
const drop=(list,i)=>()=>{change(()=>list.splice(i,1),true);say2('Удалено. Вернуть можно стрелкой отмены.')}
const box=(title,tools,...kids)=>make('div',{class:'mBox'},make('div',{class:'mBoxHead'},make('b',{textContent:title}),tools),...kids)
const service=id=>site.services.find(x=>x.id===Number(id))

/* Фотографии */
async function convert(file,fill){
 let image
 try{image=await createImageBitmap(file)}catch{
  const url=URL.createObjectURL(file)
  try{image=new Image;image.src=url;await image.decode()}catch{throw Error('Файл «'+file.name+'» не открылся. Подойдёт фото JPG, PNG или WebP.')}finally{URL.revokeObjectURL(url)}
 }
 const k=Math.min(1,1400/Math.max(image.width,image.height)),canvas=make('canvas',{width:Math.round(image.width*k),height:Math.round(image.height*k)})
 const pen=canvas.getContext('2d')
 pen.drawImage(image,0,0,canvas.width,canvas.height)
 const encode=type=>new Promise(r=>canvas.toBlob(r,type,.85))
 pen.globalCompositeOperation='destination-over';pen.fillStyle=fill;pen.fillRect(0,0,canvas.width,canvas.height)
 const blob=await encode('image/jpeg')
 const id='up:'+Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')
 await store.addPhoto(id,blob)
 return id
}
function upload(label,done,multiple=false,fill='#fff'){
 const input=make('input',{type:'file',accept:'image/*',multiple})
 input.onchange=async()=>{
  const files=[...input.files],ids=[]
  input.value=''
  say2(files.length>1?'Готовлю фотографии…':'Готовлю фото…')
  let trouble=''
  for(const f of files)try{ids.push(await convert(f,fill))}catch(e){trouble=e.message||'Фото не сохранилось. Проверьте свободное место.'}
  if(ids.length)done(ids)
  say2(trouble||(ids.length>1?'Фотографии добавлены':'Фото добавлено'))
 }
 return make('label',{class:'mBtn mMain mUpload'},label,input)
}
function choosePhoto(title,done,reset,fill){
 const used=d=>[...d.slides,...d.services,...d.heroes,...d.albums.flatMap(a=>a.photos),...d.sections].map(x=>x.image).concat(d.images.logo,d.images.faq)
 const all=new Set([...used(site),...used(base),...photos.keys()].filter(Boolean))
 const pick=id=>{picker.close();done(id)}
 picker.replaceChildren(
  make('div',{class:'mHead'},make('h2',{textContent:title}),icon('x','Закрыть',()=>picker.close())),
  make('div',{class:'mRow'},upload('Загрузить своё фото',ids=>pick(ids[0]),false,fill),reset&&button('Вернуть исходное',()=>pick(null))),
  make('div',{class:'mPhotos'},[...all].map((k,i)=>make('button',{type:'button','aria-label':'Фото '+(i+1),onclick:()=>pick(k)},make('img',{src:pic(k),alt:'',loading:'lazy'})))))
 picker.showModal()
}
const SPOTS={logo:'Логотип',faq:'Фото рядом с вопросами'}
const spot=k=>choosePhoto(SPOTS[k],id=>change(()=>{site.images[k]=id??base.images[k]},true),site.images[k]!==base.images[k],k==='logo'?site.look.orange:'#fff')

/* Разделы панели */
const thumb=k=>make('img',{class:'mThumb',src:pic(k),alt:'',loading:'lazy'})
const nextId=()=>Math.max(0,...site.services.map(x=>x.id),...base.services.map(x=>x.id))+1
function addService(){
 const id=nextId()
 change(()=>site.services.push({id,title:'',price:-1,text:'',image:'',ask:'',options:[],heroes:false,example:false,hidden:false}))
 go('service',id)
 body.querySelector('input')?.focus()
}
const photoLine=(k,title,done)=>make('div',{class:'mRow'},k&&thumb(k),upload(k?'Заменить фото':'Загрузить фото',ids=>done(ids[0])),button('Выбрать с сайта',()=>choosePhoto(title,done)))
function serviceView(){
 const x=service(arg)
 if(!x)return note('Этой услуги уже нет.')
 return [
  field('Название',x.title,v=>{x.title=v},{max:60}),
  number('Цена, ₽',x.price<0?'':x.price,v=>{x.price=v}),
  field('Коротко об услуге',x.text,v=>{x.text=v},{rows:3,max:200}),
  make('div',{class:'mField'},make('span',{textContent:'Фото'}),photoLine(x.image,'Фото услуги',id=>change(()=>{x.image=id},true))),
  box('Варианты на выбор',null,
   note('Например, виды мастер-классов. Гость выберет один, цена не меняется.'),
   x.options.length>0&&field('Вопрос над списком',x.ask,v=>{x.ask=v},{max:60}),
   ...x.options.map((o,i)=>{
    const input=make('input',{value:o,maxLength:60,'aria-label':'Вариант '+(i+1)})
    input.oninput=()=>change(()=>{x.options[i]=input.value})
    return make('div',{class:'mLine'},input,arrows(x.options,i,()=>change(()=>x.options.splice(i,1),true)))
   }),
   button('Добавить вариант',()=>{change(()=>{x.options.push('Новый вариант');x.ask||='Какой вариант?'},true);const all=body.querySelectorAll('.mLine input');all[all.length-1].select()})),
  check('Дать выбрать героя',x.heroes,v=>{x.heroes=v}),
  x.heroes&&button('Герои и их фото',()=>go('heroes'),'mWide'),
  check('Входит в кнопку «Собрать пример»',x.example,v=>{x.example=v}),
  check('Скрыть из калькулятора',x.hidden,v=>{x.hidden=v}),
  button('Удалить услугу',()=>{change(()=>site.services.splice(site.services.indexOf(x),1));go('services');say2('Услуга удалена. Вернуть можно стрелкой отмены.')},'mDanger')]
}
const TEXT_GROUPS=[['Шапка и меню',['brand','nav.']],['Первый экран',['hero.']],['Калькулятор',['calc.','bill.','say.']],['Лофт',['loft.']],['Отзывы',['reviews.']],['Вопросы',['faq.']],['Контакты',['contacts.','address']],['Заявка',['order.']]]
const setText=(key,initial)=>v=>{if(v===initial)delete site.texts[key];else site.texts[key]=v}
const dateText=d=>d.split('-').reverse().join('.')
const times=(from,to)=>Array.from({length:(to-from)/30+1},(_,i)=>[from+i*30,clock(from+i*30)])
const VIEWS={
 home:['Что поменять',()=>[
  note('Нажмите на текст или фото прямо на странице, и рядом откроется правка. Цены, даты и всё остальное есть в разделах ниже.'),
  make('nav',{class:'mMenu'},[
   ['rent','Аренда и время',money(site.rent.weekday)+' и '+money(site.rent.weekend)+', '+hours(site.rent.hours)],['closed','Занятые даты',site.closed.length?'Закрыто дат: '+site.closed.length:'Все даты открыты'],
   ['services','Программы и услуги',site.services.filter(x=>!x.hidden).map(x=>x.title).join(', ')||'Пока пусто'],['heroes','Герои',site.heroes.map(h=>h.name).join(', ')||'Пока пусто'],
   ['slides','Фото на первом экране','Кадров: '+site.slides.length],['albums','Фотоальбомы',site.albums.map(a=>a.title).join(', ')],['reviews','Отзывы',site.reviews.length+' на сайте'],['faq','Вопросы и ответы','Вопросов: '+site.faq.length],['contacts','Контакты','Телефон, ВК, карта, адрес'],
   ['photos','Логотип и оформление','Звезда, фото у вопросов'],['look','Цвета, шрифт, объявление','Готовые сочетания'],['sections','Разделы страницы','Порядок, скрытие, свои разделы'],['texts','Все тексты списком','Включая форму заявки'],['versions','Прошлые версии','Вернуть сайт как был'],['password','Пароль','Сменить пароль для входа']
  ].map(([k,t,d])=>make('button',{type:'button',onclick:()=>go(k)},make('b',{textContent:t}),make('small',{textContent:d}),make('i',{html:svg(ICON.go)})))),
  note('После кнопки «Сохранить» правки сразу видят все, кто открывает сайт. До этого они лежат в черновике на вашем устройстве.')]],
 rent:['Аренда и время',()=>{
  const r=site.rent,num=(label,k,opt)=>number(label,r[k]<0?'':r[k],v=>{r[k]=v},opt)
  return [
   make('div',{class:'mPair'},num('Будни, ₽','weekday'),num('Выходные, ₽','weekend')),
   check('Пятница по цене выходного дня',r.friday,v=>{r.friday=v}),
   make('div',{class:'mPair'},num('Длительность, часов','hours',{max:2}),num('Детей в цене','included',{max:3})),
   make('div',{class:'mPair'},num('Доплата за ребёнка, ₽','extra'),num('Детей максимум','max',{max:3})),
   make('div',{class:'mPair'},select('Открываемся',times(480,1200),r.open,v=>{r.open=Number(v)}),select('Закрываемся',times(720,1440),r.close,v=>{r.close=Number(v)})),
   note('Новые цены и часы сами подставятся в калькулятор и в тексты, где они упомянуты. Почасовая аренда и разовое посещение описаны в разделе «Вопросы и ответы».'),
   button('Занятые даты',()=>go('closed'),'mWide')]
 }],
 closed:['Занятые даты',()=>{
  const day=make('input',{type:'date','aria-label':'Дата',min:today()})
  return [
   note('Закрытую дату гость не сможет выбрать в калькуляторе. Закрывается весь день.'),
   make('div',{class:'mRow'},day,button('Закрыть дату',()=>{
    if(!day.value)return say2('Выберите дату')
    if(site.closed.includes(day.value))return say2('Эта дата уже закрыта')
    change(()=>{site.closed.push(day.value);site.closed.sort()},true)
   },'mMain')),
   make('div',{class:'mTags'},site.closed.map((d,i)=>make('button',{type:'button',class:'mChip',textContent:dateText(d)+' ×','aria-label':'Открыть дату '+dateText(d),onclick:()=>change(()=>site.closed.splice(i,1),true)}))),
   site.closed.some(d=>d<today())&&button('Убрать прошедшие даты',()=>change(()=>{site.closed=site.closed.filter(d=>d>=today())},true))]
 }],
 services:['Программы и услуги',()=>[
  button('Добавить услугу',addService,'mMain mWide'),
  ...site.services.map((x,i)=>{
   const price=make('input',{value:x.price<0?'':x.price,inputMode:'numeric',maxLength:7,'aria-label':'Цена, '+x.title})
   price.oninput=()=>{const n=price.value.replace(/\D/g,'');price.value=n;change(()=>{x.price=n===''?-1:Number(n)})}
   return make('div',{class:'mGift'+(x.hidden?' off':'')},
    make('button',{type:'button',class:'mOpen',onclick:()=>go('service',x.id)},thumb(x.image),make('span',{textContent:x.title||'Без названия'})),
    make('label',{class:'mPrice'},price,'₽'),
    make('span',{class:'mTools'},icon(x.hidden?'hidden':'eye',x.hidden?'Показать в калькуляторе':'Скрыть из калькулятора',()=>change(()=>{x.hidden=!x.hidden},true)),...arrows(site.services,i).childNodes))
  })]],
 service:['Услуга',serviceView],
 heroes:['Герои',()=>[
  upload('Добавить героя',ids=>change(()=>site.heroes.push(...ids.map(image=>({name:'Новый герой',image}))),true),true),
  note('Герои видны в калькуляторе у услуг, где включён выбор героя.'),
  ...site.heroes.map((h,i)=>box(h.name||'Герой',arrows(site.heroes,i,drop(site.heroes,i)),
   field('Имя',h.name,v=>{h.name=v},{max:40}),photoLine(h.image,'Фото героя',id=>change(()=>{h.image=id},true))))]],
 slides:['Фото на первом экране',()=>[
  upload('Добавить фото',ids=>change(()=>site.slides.push(...ids.map(image=>({image,text:'',y:50}))),true),true),
  ...site.slides.map((x,i)=>{
   const crop=make('img',{class:'mCrop',src:pic(x.image),alt:''}),range=make('input',{type:'range',min:0,max:100,value:x.y,'aria-label':'Какую часть кадра показать'})
   crop.style.objectPosition='50% '+x.y+'%'
   range.oninput=()=>{crop.style.objectPosition='50% '+range.value+'%';change(()=>{x.y=Number(range.value)})}
   const node=box(i?'Кадр '+(i+1):'Первый кадр',arrows(site.slides,i,site.slides.length>1?drop(site.slides,i):null),
    crop,make('label',{class:'mField'},make('span',{textContent:'Сдвинуть кадр выше или ниже'}),range),
    field('Подпись',x.text,v=>{x.text=v},{max:40}),photoLine('','Фото на первый экран',id=>change(()=>{x.image=id},true)))
   node.addEventListener('focusin',()=>{if(slide!==i)showSlide(i)})
   node.dataset.row=i
   return node
  })]],
 albums:['Фотоальбомы',()=>[
  ...site.albums.map((a,i)=>make('div',{class:'mGift'},
   make('button',{type:'button',class:'mOpen',onclick:()=>{showAlbum(i);go('album',i)}},thumb(a.photos[0]?.image),make('span',{textContent:(a.title||'Без названия')+' · '+a.photos.length+' фото'})),
   arrows(site.albums,i,site.albums.length>1?drop(site.albums,i):null))),
  site.albums.length<8&&button('Добавить альбом',()=>{change(()=>site.albums.push({title:'Новый альбом',photos:[]}),true);showAlbum(site.albums.length-1);go('album',site.albums.length-1)},'mWide')]],
 album:['Альбом',()=>{
  const a=site.albums[arg]
  if(!a)return note('Этого альбома уже нет.')
  return [
   field('Название',a.title,v=>{a.title=v},{max:30}),
   upload('Добавить фото',ids=>change(()=>a.photos.push(...ids.map(image=>({image,text:''}))),true),true),
   ...a.photos.map((p,i)=>{
    const input=make('input',{value:p.text,maxLength:80,placeholder:'Подпись','aria-label':'Подпись к фото '+(i+1)})
    input.oninput=()=>change(()=>{p.text=input.value})
    const node=box('Фото '+(i+1),arrows(a.photos,i,drop(a.photos,i)),make('div',{class:'mLine'},thumb(p.image),input))
    node.dataset.row=i
    return node
   })]
 }],
 reviews:['Отзывы',()=>[
  button('Добавить отзыв',()=>change(()=>site.reviews.unshift({name:'',date:'',text:''}),true),'mMain mWide'),
  ...site.reviews.map((x,i)=>{
   const node=box(x.name||'Новый отзыв',arrows(site.reviews,i,drop(site.reviews,i)),
    field('Имя',x.name,v=>{x.name=v},{max:60}),field('Дата',x.date,v=>{x.date=v},{max:40}),field('Текст',x.text,v=>{x.text=v},{rows:4,max:700}))
   node.dataset.row=i
   return node
  })]],
 faq:['Вопросы и ответы',()=>[
  ...site.faq.map((x,i)=>{
   const node=box(x.q||'Новый вопрос',arrows(site.faq,i,drop(site.faq,i)),
    field('Вопрос',x.q,v=>{x.q=v},{rows:2,max:140}),field('Ответ',x.a,v=>{x.a=v},{rows:5,max:1200}),
    field('Надпись на ссылке',x.link,v=>{x.link=v},{max:60}),field('Ссылка, если нужна',x.url,v=>{x.url=v.trim()},{max:300,type:'url',placeholder:'https://'}))
   node.dataset.row=i
   return node
  }),
  button('Добавить вопрос',()=>change(()=>site.faq.push({q:'Новый вопрос',a:'',link:'',url:''}),true),'mWide')]],
 contacts:['Контакты',()=>{
  const c=site.contacts
  return [
   field('Телефон',c.phone,v=>{c.phone=v},{max:24,type:'tel'}),
   field('Группа ВК',c.vk,v=>{c.vk=v.trim()},{max:300,type:'url'}),
   field('Ссылка на карту',c.map,v=>{c.map=v.trim()},{max:900,type:'url'}),
   field('Ссылка на отзывы',c.reviews,v=>{c.reviews=v.trim()},{max:300,type:'url'}),
   field('Адрес',wording('address'),setText('address',words.address),{rows:3,max:200}),
   ...c.links.map((x,i)=>box(x.name||'Ссылка',arrows(c.links,i,drop(c.links,i)),field('Название',x.name,v=>{x.name=v},{max:30}),field('Ссылка',x.url,v=>{x.url=v.trim()},{max:300,type:'url',placeholder:'https://'}))),
   button('Добавить мессенджер или ссылку',()=>change(()=>c.links.push({name:'MAX',url:''}),true),'mWide')]
 }],
 photos:['Логотип и оформление',()=>Object.keys(SPOTS).map(k=>make('button',{type:'button',class:'mSpot',onclick:()=>spot(k)},thumb(site.images[k]),make('span',{},make('b',{textContent:SPOTS[k]}),make('small',{textContent:'Заменить'}))))],
 look:['Цвета, шрифт, объявление',()=>{
  const sets=[['Хэппи',base.look],['Арбуз',{orange:'#ff8f8f',ink:'#6b1238',blue:'#a81a4b',mint:'#a5ec8b',cream:'#fff6f1'}],['Море',{orange:'#7fd4ff',ink:'#0e3a75',blue:'#0b5fc4',mint:'#ffe066',cream:'#f3fbff'}],['Лаванда',{orange:'#cdb4ff',ink:'#3d1f86',blue:'#6231c9',mint:'#ffd45e',cream:'#fbf8ff'}],['Лайм',{orange:'#ffd23f',ink:'#17513f',blue:'#11734f',mint:'#ff9ecb',cream:'#fffbe8'}]]
  return [
   field('Объявление над шапкой',site.banner,v=>{site.banner=v},{rows:2,max:160,placeholder:'31 декабря работаем до 16:00'}),
   make('div',{class:'mField'},make('span',{textContent:'Готовые сочетания'}),make('div',{class:'mSets'},sets.map(([name,c])=>make('button',{type:'button','aria-pressed':String(COLORS.every(k=>c[k]===site.look[k])),onclick:()=>change(()=>{for(const k of COLORS)site.look[k]=c[k]},true)},make('i',{style:`background:linear-gradient(90deg,${c.orange} 34%,${c.ink} 34% 67%,${c.mint} 67%)`}),name)))),
   make('div',{class:'mColors'},[['orange','Основной фон'],['ink','Заголовки'],['blue','Кнопки'],['mint','Акценты'],['cream','Светлый фон']].map(([k,t])=>field(t,site.look[k],v=>{site.look[k]=v},{type:'color'}))),
   select('Шрифт заголовков',[['Party','Праздничный, как сейчас'],['Nunito','Спокойный'],['Note','Рукописный']],site.look.font,v=>{site.look.font=v}),
   field('Название во вкладке и поиске',site.title,v=>{site.title=v},{rows:2,max:110})]
 }],
 sections:['Разделы страницы',()=>[
  ...site.sections.map((x,i)=>box({calc:'Калькулятор',loft:'Наш лофт',parents:'Отзывы',faq:'Вопросы и ответы'}[x.id]||x.title||'Свой раздел',arrows(site.sections,i,x.own?drop(site.sections,i):null),
   check('Показывать',x.on,v=>{x.on=v}),
   ...(x.own?[field('Заголовок',x.title,v=>{x.title=v},{max:80}),field('Текст',x.text,v=>{x.text=v},{rows:5,max:1500}),
    field('Надпись на кнопке',x.button,v=>{x.button=v},{max:40}),field('Куда ведёт кнопка',x.url,v=>{x.url=v.trim()},{max:300,placeholder:'https:// или #calc'}),
    make('div',{class:'mRow'},x.image&&thumb(x.image),button(x.image?'Заменить фото':'Добавить фото',()=>choosePhoto('Фото раздела',id=>change(()=>{x.image=id},true))),x.image&&button('Убрать',()=>change(()=>{x.image=''},true)))]:[]))),
  button('Добавить свой раздел',()=>{
   const id='own-'+Date.now().toString(36)
   change(()=>site.sections.push({id,on:true,own:true,title:'Новый раздел',text:'',button:'',url:'',image:''}),true)
   document.getElementById(id).scrollIntoView({block:'center'})
  },'mWide'),
  note('Шапка, первый экран и контакты всегда на месте.')]],
 texts:['Все тексты',()=>{
  const keys=[...Object.keys(words),...Object.keys(phrases).map(k=>'say.'+k)],taken=new Set()
  return [note('Слова в фигурных скобках сайт заменит сам ценами и часами из раздела «Аренда и время», их лучше оставить.'),...TEXT_GROUPS.map(([name,starts])=>{
   const list=keys.filter(k=>!taken.has(k)&&starts.some(s=>k===s||s.endsWith('.')&&k.startsWith(s)))
   list.forEach(k=>taken.add(k))
   return make('details',{class:'mBox'},make('summary',{textContent:name}),list.map(k=>{
    const phrase=k.startsWith('say.')&&phrases[k.slice(4)],initial=phrase?phrase[1]:words[k],value=site.texts[k]??initial
    return field(phrase?phrase[0]:initial.replace(/\n/g,' ').slice(0,48),value,setText(k,initial),{rows:Math.min(6,Math.ceil(value.length/40)+value.split('\n').length-1)||1,max:900})
   }))
  })]
 }],
 versions:['Прошлые версии',()=>[
  note('Сайт хранит последние 20 сохранений. Возвращённая версия сразу появится у гостей.'),
  ...past.filter(h=>h.rev!==rev).map(h=>make('div',{class:'mLine'},make('span',{textContent:new Date(h.created*1000).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}),button('Вернуть',()=>ask('Вернуть эту версию?',dirty?'Она заменит сайт, несохранённые правки пропадут.':'Она заменит нынешний сайт. Его тоже можно будет вернуть из этого списка.',[['Вернуть',async()=>{
   try{const next=take(await api('restore',{rev:h.rev,base:rev}));change(()=>{site=next},true);undo.length=0;dirty=false;settle();state();draw();say2('Версия вернулась на сайт.')}
   catch(e){if(e.status===401)login();if(e.status===409)conflict();else say2(e.message)}
  }],['Отмена',()=>{}]])))),
  past.length<2&&note('Прошлые версии появятся после первого сохранения.'),
  button('Открыть исходный сайт',()=>{change(()=>{site=structuredClone(base)},true);say2('Открыт исходный вариант. На сайт он попадёт после кнопки «Сохранить».')},'mWide')]],
 password:['Пароль',()=>{
  const old=make('input',{type:'password',autocomplete:'current-password',maxLength:128}),next=make('input',{type:'password',autocomplete:'new-password',maxLength:128})
  return [make('label',{class:'mField'},make('span',{textContent:'Нынешний пароль'}),old),make('label',{class:'mField'},make('span',{textContent:'Новый пароль'}),next,make('small',{textContent:'Не короче 12 символов'})),
   button('Сменить пароль',async()=>{
    if(next.value.trim().length<12)return say2('Новый пароль короче 12 символов')
    try{await api('password',{current:old.value.trim(),next:next.value.trim()});go('home');say2('Пароль изменён. Войдите с новым.');login()}
    catch(e){if(e.status===401)login();else say2(e.status===400?'Новый пароль должен отличаться от нынешнего':e.message)}
   },'mMain mWide'),
   note('Если забудете пароль, напишите Леонтию, он выдаст новый.')]
 }]
}

/* Правка нажатием на страницу */
function closeBubble(){
 bubble?.remove();bubble=null
 $$('.mNow').forEach(n=>n.classList.remove('mNow'))
}
function editText(target,key){
 closeBubble()
 if(innerWidth<=740)openPanel(false)
 const area=make('textarea',{value:wording(key),maxLength:900,rows:Math.min(7,Math.ceil(wording(key).length/34)+wording(key).split('\n').length-1)||1,'aria-label':'Текст'})
 area.oninput=()=>{change(()=>setText(key,words[key])(area.value));reset.hidden=!(key in site.texts)}
 area.onkeydown=e=>{if(e.key==='Escape')closeBubble()}
 const reset=button('Исходный текст',()=>{change(()=>{delete site.texts[key]});area.value=words[key];reset.hidden=true})
 reset.hidden=!(key in site.texts)
 bubble=make('div',{id:'mBubble',role:'dialog','aria-label':'Правка текста'},area,make('div',{class:'mRow'},button('Готово',closeBubble,'mMain'),reset))
 document.body.append(bubble)
 target.classList.add('mNow')
 if(innerWidth>740){
  const r=target.getBoundingClientRect(),h=bubble.offsetHeight,w=bubble.offsetWidth
  const under=r.bottom+12+h<innerHeight
  bubble.style.left=Math.max(12,Math.min(r.left,innerWidth-w-12-(panel.hidden?0:panel.offsetWidth)))+'px'
  bubble.style.top=Math.max(72,Math.min(under?r.bottom+12:r.top-h-12,innerHeight-h-12))+'px'
 }else target.scrollIntoView({block:'center'})
 area.focus({preventScroll:true})
}
addEventListener('scroll',()=>{if(bubble&&innerWidth>740&&!bubble.contains(document.activeElement))closeBubble()},{passive:true})
document.addEventListener('click',e=>{
 if(!open||!editing||e.target.closest('#mLogin,#mBar,#mPanel,#mBubble,#mPicker,#mToast'))return
 const hit=s=>e.target.closest(s)
 const stop=()=>{e.preventDefault();e.stopPropagation()}
 const text=hit('[data-t]'),card=hit('[data-service]'),image=hit('[data-img]'),own=hit('[data-section]'),area=hit('[data-panel]'),anchor=hit('a')
 if(text){stop();return editText(text,text.dataset.t)}
 if(card){stop();return go('service',Number(card.dataset.service),false)}
 if(hit('.extraOpt')){stop();const id=hit('.extraOpt').parentNode.querySelector('[data-service]').dataset.service;return hit('.heroes')?go('heroes',null,false):go('service',Number(id),false)}
 if(image){stop();return spot(image.dataset.img)}
 if(own){stop();return go('sections',null,false)}
 if(area){
  const name=area.dataset.panel
  // Листать кадры и переключать альбомы можно и во время правки
  if(hit('[data-step]')){openRow('slides',slide);return}
  if(hit('[data-album]')){go('album',Number(hit('[data-album]').dataset.album),false);return}
  stop()
  if(name==='slides')return openRow('slides',slide)
  if(name==='albums')return openRow('album',[...$('#gallery').children].indexOf(hit('#gallery button')),album)
  if(name==='reviews')return openRow('reviews',hit('[data-row]')?.dataset.row)
  if(name==='faq')return openRow('faq',hit('[data-row]')?.dataset.row)
  return go(name,null,false)
 }
 if(anchor){
  if(anchor.getAttribute('href')==='#master'||!anchor.getAttribute('href')?.startsWith('#'))stop()
 }
},true)
function openRow(name,i,value=null){
 go(name,value,false)
 body.querySelector('[data-row="'+i+'"]')?.scrollIntoView({block:'start'})
}

async function enterStudio(){
 let data
 try{data=await api('editor')}catch(e){
  if(e.status===401)login()
  else ask('Редактор не открылся',e.message,[['Повторить',enterStudio],['Вернуться на сайт',leave]])
  return
 }
 site=take(data)
 let word=''
 try{
  await store.loadPhotos()
  const draft=await store.get('draft')
  if(draft?.site){
   const live=JSON.stringify(site)
   last=live
   site=complete(draft.site);dirty=true
   undo.push(live)
   word=draft.rev===rev?'Открыт черновик с прошлого раза. Стрелка отмены вернёт вариант с сайта.':'Открыт ваш черновик, но сайт с тех пор меняли. Стрелка отмены вернёт свежий вариант с сайта.'
  }
 }catch{word='В приватном окне черновик не сохранится. Откройте сайт в обычном.'}
 last=JSON.stringify(site)
 open=true
 bar.hidden=false
 document.body.classList.add('mReady')
 refresh();setEditing(true);state()
 if(innerWidth>740)go('home');else openPanel(false)
 if(word)say2(word)
}
bar.hidden=true;panel.hidden=true
enterStudio()

}
