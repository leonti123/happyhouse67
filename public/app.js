const LEAD_URL='https://script.google.com/macros/s/AKfycby3_mdaCfx-Kv0MWD1RiwXnmTO47GtAS9zrH0WZsPcyeEGYHIRrXQjAU_EtMCfIypOW/exec'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const base=window.SITE
let site=structuredClone(base)
// Черновик мастера и новые фотографии до сохранения лежат в браузере
const photos=new Map()
const store={
 open(){return this.ready??=new Promise((ok,no)=>{
  const q=indexedDB.open('happyhouse67-master',1)
  q.onupgradeneeded=()=>{q.result.createObjectStore('site');q.result.createObjectStore('photos')}
  q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)
 })},
 async run(name,mode,work){
  const base=await this.open()
  return new Promise((ok,no)=>{
   const tx=base.transaction(name,mode),q=work(tx.objectStore(name))
   tx.oncomplete=()=>ok(q?.result);tx.onerror=tx.onabort=()=>no(tx.error)
  })
 },
 get(key){return this.run('site','readonly',s=>s.get(key))},
 set(key,value){return this.run('site','readwrite',s=>s.put(value,key))},
 async loadPhotos(){
  const keys=await this.run('photos','readonly',s=>s.getAllKeys()),blobs=await this.run('photos','readonly',s=>s.getAll())
  keys.forEach((k,i)=>{if(!photos.has(k))photos.set(k,{blob:blobs[i],url:URL.createObjectURL(blobs[i])})})
 },
 async addPhoto(id,blob){
  await this.run('photos','readwrite',s=>s.put(blob,id))
  photos.set(id,{blob,url:URL.createObjectURL(blob)})
 }
}
const complete=data=>({...structuredClone(base),...data})
const pic=k=>!k?'star.svg':k.startsWith('up:')?photos.get(k)?.url||'star.svg':k.startsWith('/api/photo/')?k:'img/'+k+'.webp'
const link=url=>/^https:\/\/[^\s"<>]+$/i.test(url||'')
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
const money=n=>String(n).replace(/(\d)(?=(\d{3})+$)/g,'$1 ')+' ₽'
const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
const hours=n=>n+(n%10===1&&n%100!==11?' час':n%10>1&&n%10<5&&(n%100<10||n%100>20)?' часа':' часов')

/* Тексты. Слова в фигурных скобках берутся из тарифов, цена меняется сразу везде */
const phrases={
 weekday:['Название буднего тарифа','{дни}'],
 weekend:['Название тарифа выходного дня','{дни}'],
 surcharge:['Доплата в смете','Доплата за детей'],
 rentLine:['Аренда в смете','Лофт на {часы}'],
 heroAsk:['Вопрос о герое','Кого пригласим?'],
 heroOwn:['Поле для своего героя','Любимый герой'],
 heroNote:['Подпись о герое','Уточним, свободен ли герой в ваш день.'],
 closed:['Дата занята','На эту дату лофт уже занят. Выберите другой день.']
}
const tokens={'будни':()=>money(site.rent.weekday),'выходные':()=>money(site.rent.weekend),'доплата':()=>money(site.rent.extra),'дети':()=>site.rent.included,'стол':()=>site.rent.max,'часы':()=>hours(site.rent.hours),'открытие':()=>clock(site.rent.open),'закрытие':()=>clock(site.rent.close)}
const fill=(text,more={})=>text.replace(/\{([а-я]+)\}/g,(m,k)=>more[k]??tokens[k]?.()??m).replace(/(^|[\s(«])([а-яё]{1,2}) (?=\S)/gi,'$1$2\u00a0').replace(/(\d) (?=[а-яё₽])/gi,'$1\u00a0')
const say=(key,more)=>fill(site.texts['say.'+key]??phrases[key][1],more)
const readText=el=>[...el.childNodes].map(n=>n.nodeName==='BR'?'\n':n.textContent).join('').replace(/[ \t]*\n[ \t]*/g,'\n').trim()
function writeText(el,text){
 el.replaceChildren(...text.split('\n').flatMap((line,i)=>i?[document.createElement('br'),line]:[line]))
}
const words={}
$$('[data-t]').forEach(el=>{words[el.dataset.t]??=readText(el)})
const wording=key=>site.texts[key]??words[key]

/* Шапка и главный экран */
const menu=open=>{$('#nav').classList.toggle('open',open);$('#menu').setAttribute('aria-expanded',open)}
document.addEventListener('click',e=>menu(!!e.target.closest('#menu')&&!$('#nav').classList.contains('open')))
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
let slide=0
function showSlide(n){
 const list=site.slides
 slide=(n+list.length)%list.length
 const {image,text,y}=list[slide],img=$('#mainpic'),src=pic(image)
 if(img.getAttribute('src')!==src)img.src=src
 img.alt=text||'Праздник в лофте'
 // У первого исходного кадра своё кадрирование для телефона
 img.style.objectPosition=image==='party'&&y===62?'':'50% '+y+'%'
 $('#cap').textContent=text
 $$('[data-step]').forEach(b=>{b.style.visibility=list.length<2?'hidden':''})
}
for(const button of $$('[data-step]'))button.onclick=()=>showSlide(slide+Number(button.dataset.step))

/* Альбомы */
const zoom=$('#zoom')
let album=0,photo=0
function showPhoto(n){
 const list=site.albums[album].photos
 photo=(n+list.length)%list.length
 const {image,text}=list[photo]
 $('#zoom img').src=pic(image)
 $('#zoom img').alt=text
 $('#photoTitle').textContent=text
 $('#photoCount').textContent=(photo+1)+' / '+list.length
}
function showAlbum(index){
 album=site.albums[index]?index:0
 $('.albums').hidden=site.albums.length<2
 $('.albums').classList.toggle('many',site.albums.length>2||site.albums.reduce((n,a)=>n+a.title.length,0)>26)
 $('.albums').replaceChildren(...site.albums.map((a,i)=>{
  const b=el('button','',a.title)
  b.dataset.album=i
  b.setAttribute('aria-pressed',String(i===album))
  b.onclick=()=>{showAlbum(i);$$('[data-album]')[i].focus({preventScroll:true})}
  return b
 }))
 const list=site.albums[album]?.photos||[]
 // Первый и последний кадр широкие, когда сетка из пяти колонок сходится ровно
 $('#gallery').classList.toggle('even',list.length%5!==3)
 $('#gallery').replaceChildren(...list.map((p,n)=>{
  const b=el('button'),im=new Image
  im.loading='lazy';im.src=pic(p.image);im.alt=p.text||'Фото '+(n+1)
  b.append(im);b.onclick=()=>{showPhoto(n);zoom.showModal()}
  return b
 }))
}
$('#prev').onclick=()=>showPhoto(photo-1)
$('#next').onclick=()=>showPhoto(photo+1)
zoom.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight')showPhoto(photo+1)
 if(e.key==='ArrowLeft')showPhoto(photo-1)
})
function swipe(node,move){
 let x,y
 node.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true})
 node.addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y
  if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)move(dx<0?1:-1)
 },{passive:true})
}
swipe($('#zoom img'),by=>showPhoto(photo+by))
swipe($('#mainpic'),by=>showSlide(slide+by))
let pending=false
for(const dlg of $$('dialog')){
 dlg.querySelector('.close').onclick=()=>dlg.close()
 dlg.addEventListener('click',e=>{const r=dlg.getBoundingClientRect()
  if(e.target===dlg&&!pending&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dlg.close()})
}

/* Калькулятор */
let kids=8,rate=0,details='',total=0
const picked=new Set(),option={},hero={}
const date=$('#date'),start=$('#start'),rates=$$('[data-rate]')
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date())
date.min=today()
const clean=s=>s.trim().replace(/\s+/g,' ')
const offered=()=>site.services.filter(s=>!s.hidden)
function paintExtras(){
 const list=offered()
 for(const id of picked)if(!list.some(s=>s.id===id))picked.delete(id)
 $('#extras').replaceChildren(...list.map(s=>{
  const wrap=el('div'),label=el('label','addon'),im=new Image,text=el('span'),box=el('input')
  label.dataset.service=s.id
  im.loading='lazy';im.alt='';im.src=pic(s.image)
  text.append(s.title,el('small','',fill(s.text)),el('b','','+ '+money(s.price)))
  box.type='checkbox';box.checked=picked.has(s.id)
  label.append(im,text,box)
  wrap.append(label)
  const panels=[]
  if(s.options.length){
   const p=el('label','extraOpt',s.ask),select=el('select')
   select.append(...s.options.map(t=>new Option(t,t)))
   if(!s.options.includes(option[s.id]))option[s.id]=s.options[0]
   select.value=option[s.id]
   select.onchange=()=>{option[s.id]=select.value;update()}
   p.append(select);panels.push(p)
  }
  if(s.heroes){
   const p=el('div','extraOpt'),row=el('div','heroes'),own=el('label','',say('heroOwn')+' '),input=el('input')
   const mark=()=>[...row.children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.hero===input.value)))
   input.type='text';input.maxLength=60;input.placeholder='Или впишите свой вариант';input.value=hero[s.id]||''
   row.append(...site.heroes.map(h=>{
    const b=el('button'),im=new Image
    b.type='button';b.dataset.hero=h.name;im.alt='';im.loading='lazy';im.src=pic(h.image)
    b.append(im,h.name)
    b.onclick=()=>{input.value=input.value===h.name?'':h.name;input.oninput()}
    return b
   }))
   input.oninput=()=>{hero[s.id]=input.value;mark();update()}
   own.append(el('small','','по желанию'),input)
   p.append(el('b','',say('heroAsk')),...(site.heroes.length?[row]:[]),own,el('small','',say('heroNote')))
   mark();panels.push(p)
  }
  panels.forEach(p=>{p.hidden=!box.checked;wrap.append(p)})
  box.onchange=()=>{
   if(box.checked)picked.add(s.id)
   else{picked.delete(s.id);delete option[s.id];delete hero[s.id];paintExtras();$('[data-service="'+s.id+'"] input').focus({preventScroll:true})}
   panels.forEach(p=>{p.hidden=!box.checked})
   update()
  }
  return wrap
 }))
}
function paintRent(){
 const r=site.rent,days=r.friday?['Пн – Чт','Пт – Вс']:['Пн – Пт','Сб – Вс']
 rates.forEach((b,i)=>{
  b.querySelector('span').textContent=say(i?'weekend':'weekday',{дни:days[i]})
  b.querySelector('b').textContent=money(i?r.weekend:r.weekday)
 })
 const was=start.value
 start.length=1
 for(let m=r.open;m<=r.close-r.hours*60;m+=30)start.add(new Option(clock(m),m))
 start.value=was
 if(start.selectedIndex<0)start.value=''
 kids=Math.min(kids,r.max)
}
const period=()=>start.value?clock(+start.value)+'–'+clock(+start.value+site.rent.hours*60):''
const line=(title,value)=>{const row=el('div','line');row.append(el('span','',title),el('b','',value));return row}
function update(){
 const r=site.rent,busy=site.closed.includes(date.value)
 $('#kids').textContent=kids
 $('#more').disabled=kids>=r.max
 $('#less').disabled=kids===1
 if(date.value)rate=Number([0,6,...(r.friday?[5]:[])].includes(date.valueAsDate.getUTCDay()))
 rates.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===rate)))
 $('#busy').hidden=!busy
 $('#busy').textContent=busy?say('closed'):''
 date.setCustomValidity(busy?say('closed'):'')
 const day=date.value?date.value.split('-').reverse().join('.')+' ('+['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][date.valueAsDate.getUTCDay()]+')':rates[rate].querySelector('span').textContent
 const rows=[[say('rentLine')+' · '+day,rate?r.weekend:r.weekday]],over=kids-r.included
 if(over>0&&r.extra)rows.push([say('surcharge')+' ('+over+' × '+money(r.extra)+')',over*r.extra])
 for(const s of offered())if(picked.has(s.id))rows.push([[s.title,s.options.length&&option[s.id],s.heroes&&clean(hero[s.id]||'')].filter(Boolean).join(' · '),s.price])
 total=rows.reduce((sum,row)=>sum+row[1],0)
 $('#rows').replaceChildren(...rows.map(([t,v])=>line(t,money(v))))
 $('#sum').textContent=$('#mini b').textContent=money(total)
 const time=period()
 $('#time').textContent='Детей — '+kids+(time?' · '+time:'')
 details=['Детей — '+kids,time&&'Желаемое время '+time,...rows.map(([t,v])=>t+' '+money(v)),'итого '+money(total)].filter(Boolean).join(', ')
}
rates.forEach((b,i)=>b.onclick=()=>{if(rate!==i)date.value='';rate=i;update()})
date.oninput=start.oninput=update
$('#more').onclick=()=>{kids=Math.min(site.rent.max,kids+1);update()}
$('#less').onclick=()=>{kids=Math.max(1,kids-1);update()}
function forget(){picked.clear();for(const o of [option,hero])for(const k in o)delete o[k]}
$('#reset').onclick=()=>{
 kids=Math.min(8,site.rent.max);rate=0;date.value='';start.value=''
 forget();paintExtras();update()
}
$('#example').onclick=()=>{
 picked.clear()
 for(const s of offered())if(s.example)picked.add(s.id)
 paintExtras();update()
 $('.options h3:nth-of-type(2)').scrollIntoView({block:'start'})
}
$('#mini button').onclick=()=>$('.bill').scrollIntoView({block:'start'})
function sticky(){
 $('#mini').hidden=innerWidth>900||$('#calc').hidden||$('#calc').getBoundingClientRect().top>110||$('.bill').getBoundingClientRect().top<innerHeight-95
}
new ResizeObserver(sticky).observe($('.options'))
addEventListener('scroll',sticky,{passive:true});addEventListener('resize',sticky)

/* Заявка */
const form=$('#lead'),nameField=form.elements.name,phone=form.elements.phone,send=form.querySelector('[type=submit]')
$('#request').onclick=()=>{
 date.min=today();if(!date.reportValidity())return
 update()
 $('#choice').replaceChildren('Детей — '+kids+(period()?' · '+period():''),...[...$('#rows').children].map(r=>r.cloneNode(true)))
 $('#amount').textContent='Итого '+money(total)
 $('#order').showModal()
}
nameField.oninput=()=>nameField.setCustomValidity('')
phone.oninput=()=>phone.setCustomValidity('')
const rejectedText=$('#error').textContent
$('#order').addEventListener('cancel',e=>{if(pending)e.preventDefault()})
form.onsubmit=async e=>{
 e.preventDefault()
 if(pending)return
 if(window.masterMode)return masterNote('В режиме мастера заявки не отправляются. Проверить форму можно на обычной странице.')
 if(!/\p{L}/u.test(nameField.value)){nameField.setCustomValidity('Введите имя');nameField.reportValidity();return}
 if(!/^[+\d\s()\-]+$/.test(phone.value)||!/^([78]?\d{10})$/.test(phone.value.replace(/\D/g,''))){phone.setCustomValidity('Введите номер из 10 цифр или 11 цифр с 7 или 8');phone.reportValidity();return}
 const payload={site:location.hostname,name:clean(nameField.value),phone:clean(phone.value),details:clean('Макет happyhouse67, '+details),comment:clean(form.elements.comment.value),website:form.elements.website.value}
 pending=true;send.disabled=$('#order .close').disabled=true;$('#error').hidden=true
 send.textContent='Отправляем…'
 try{
  const res=await fetch(LEAD_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),signal:AbortSignal.timeout(25000)})
  if(!res.ok)throw Error('http')
  const result=await res.json()
  if(result?.ok!==true){
   $('#error').textContent=rejectedText
   $('#error').hidden=false
   return
  }
  form.hidden=true;$('#thanks').hidden=false;$('#title').textContent='Заявка отправлена'
  form.elements.comment.value=nameField.value=phone.value=''
 }catch{
  $('#error').textContent='Ответ не получен. Заявка могла дойти. Чтобы избежать дубля, уточните у Леонтия, получил ли он её. Введённые данные сохранены в форме.'
  $('#error').hidden=false
 }
 finally{pending=false;send.disabled=$('#order .close').disabled=false;writeText(send,fill(wording('order.btn')))}
}
$('#order').onclose=()=>{form.hidden=false;$('#error').hidden=$('#thanks').hidden=true;writeText($('#title'),fill(wording('order.title')))}

/* Вся страница собирается из site */
const dial=()=>{
 const n=site.contacts.phone.replace(/\D/g,'')
 return '+'+(n.length===11&&n[0]==='8'?'7'+n.slice(1):n)
}
const fonts={Party:'Party,sans-serif',Nunito:'Nunito,sans-serif',Note:'NoteHead,cursive'}
const COLORS=['orange','ink','blue','mint','cream']
const light=hex=>[1,3,5].reduce((sum,i,j)=>{
 const v=parseInt(hex.slice(i,i+2),16)/255
 return sum+[.2126,.7152,.0722][j]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
},0)
const contrast=hex=>light(hex)>.3?'#1a1f38':'#ffffff'
function paintLook(){
 const css=document.documentElement.style,look=site.look
 css.cssText=''
 if(COLORS.some(k=>look[k]!==base.look[k])){
  for(const k of COLORS)css.setProperty('--'+k,look[k])
  css.setProperty('--navy',`color-mix(in srgb,${look.ink} 72%,black)`)
  css.setProperty('--on-ink',contrast(look.ink));css.setProperty('--on-blue',contrast(look.blue))
  css.setProperty('--press',`color-mix(in srgb,${look.blue} 62%,black)`)
  css.setProperty('--glow',`color-mix(in srgb,${look.orange} 82%,white)`)
  css.setProperty('--sun',`color-mix(in srgb,${look.orange} 32%,white)`)
  css.setProperty('--sea',`color-mix(in srgb,${look.mint} 64%,white)`)
  css.setProperty('--pick',`color-mix(in srgb,${look.mint} 34%,white)`)
  css.setProperty('--sea2',`color-mix(in srgb,${look.mint} 36%,white)`)
 }
 css.setProperty('--head',fonts[look.font]||fonts.Party)
 document.body.dataset.head=look.font
 $('meta[name=theme-color]').content=look.orange
}
function paintSections(){
 const foot=$('main')
 $$('.ownSection').forEach(n=>n.remove())
 for(const row of site.sections){
  let node=document.getElementById(row.id)
  if(row.own){
   node=el('section','wrap pad ownSection'+(row.image?'':' plain'))
   node.id=node.dataset.section=row.id
   const box=el('div'),head=el('h2'),text=el('p')
   writeText(head,fill(row.title));writeText(text,fill(row.text))
   box.append(head,text)
   if(row.button&&(link(row.url)||/^#[\w-]+$/.test(row.url))){
    const a=el('a','button',row.button)
    a.href=row.url
    if(link(row.url)){a.target='_blank';a.rel='noopener'}
    box.append(a)
   }
   node.append(box)
   if(row.image){const im=new Image;im.src=pic(row.image);im.alt=row.title;im.loading='lazy';node.append(im)}
  }
  node.hidden=!row.on||row.id==='parents'&&!site.reviews.length||row.id==='faq'&&!site.faq.length
  foot.append(node)
  const a=$('#nav a[href="#'+row.id+'"]')
  if(a){a.hidden=node.hidden;$('#nav a[href="#contacts"]').before(a)}
 }
 // Раздел сразу после волны отступает от неё, даже если соседний скрыт
 const seen=[...foot.children].filter(n=>!n.hidden)
 seen.forEach((n,i)=>n.classList.toggle('afterWave',seen[i-1]?.id==='loft'))
 $$('a.button[href="#calc"]').forEach(a=>{if(!a.closest('.ownSection'))a.hidden=$('#calc').hidden})
}
function paintContacts(){
 const c=site.contacts
 $$('a[href^="tel:"]').forEach(a=>{a.href='tel:'+dial();a.setAttribute('aria-label','Позвонить '+c.phone)})
 $$('.num').forEach(n=>{n.textContent=c.phone})
 for(const [sel,url] of [['a.vk',c.vk],['#map',c.map],['#reviewsLink',c.reviews]])$$(sel).forEach(a=>{
  a.hidden=!link(url)
  if(link(url))a.href=url
 })
 $$('.contact .extra').forEach(a=>a.remove())
 for(const x of c.links)if(link(x.url)){
  const a=el('a','textlink extra',x.name+' ↗')
  a.href=x.url;a.target='_blank';a.rel='noopener'
  $('.contact .button').before(a)
 }
}
function paintReviews(){
 $('.quotes').replaceChildren(...site.reviews.map((r,i)=>{
  const q=el('blockquote','','«'+r.text+'»')
  q.dataset.row=i
  q.append(el('cite','',[r.name,r.date].filter(Boolean).join(' · ')))
  return q
 }))
}
function paintFaq(){
 const opened=$$('#answers details').map(d=>d.open)
 $('#answers').replaceChildren(...site.faq.map((f,i)=>{
  const d=el('details'),p=el('p')
  d.dataset.row=i;d.open=!!opened[i]
  writeText(p,fill(f.a))
  if(f.link&&link(f.url)){const a=el('a','',f.link);a.href=f.url;a.target='_blank';a.rel='noopener';p.append(document.createElement('br'),a)}
  d.append(el('summary','',fill(f.q)),p)
  return d
 }))
}
function paint(){
 document.title=site.title
 $$('[data-t]').forEach(n=>{
  const text=fill(wording(n.dataset.t))
  if(readText(n)!==text)writeText(n,text)
  n.classList.toggle('blank',!text)
 })
 $('#banner').hidden=!site.banner
 $('#banner').textContent=site.banner
 const logo=pic(site.images.logo)
 $$('[data-img=logo]').forEach(n=>{n.src=logo})
 $('link[rel=icon]').href=logo
 $('[data-img=faq]').src=pic(site.images.faq)
 paintLook();paintSections();paintContacts();paintReviews();paintFaq();paintRent();paintExtras()
 showSlide(slide);showAlbum(album);update();sticky()
}
function openMaster(){
 if(window.masterMode||location.hash!=='#master')return
 window.masterMode=true
 const css=document.createElement('link'),js=document.createElement('script')
 css.rel='stylesheet';css.href='master.css?v=2';js.src='master.js?v=2'
 js.onerror=()=>{window.masterMode=false}
 document.head.append(css,js)
}
async function card(){
 for(let i=0;;i++)try{
  if(!i)return await window.firstCard
  const r=await fetch('/api/card',{cache:'no-store',signal:AbortSignal.timeout(9000)})
  if(!r.ok)throw Error(r.status)
  return await r.json()
 }catch(e){if(i>1)throw e;await new Promise(r=>setTimeout(r,700))}
}
async function boot(){
 let fresh=true
 try{site=complete((await card()).shop);paint()}
 catch(e){
  console.error(e)
  fresh=false
  site=structuredClone(base);paint()
  $('#banner').hidden=false
  $('#banner').textContent='Не удалось загрузить свежие цены. Обновите страницу или позвоните '+site.contacts.phone+'.'
 }
 document.documentElement.classList.remove('loading')
 if(fresh&&location.hash.length>1&&location.hash!=='#master')document.getElementById(location.hash.slice(1))?.scrollIntoView()
 openMaster()
}
window.addEventListener('hashchange',openMaster)
boot()
