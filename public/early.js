// Свежие данные запрашиваем сразу, страницу показываем уже с ними
document.documentElement.classList.add('loading')
window.firstCard=fetch('/api/card',{cache:'no-store',signal:AbortSignal.timeout(9000)}).then(r=>r.ok?r.json():Promise.reject(r.status))
window.firstCard.catch(()=>{})
setTimeout(()=>document.documentElement.classList.remove('loading'),12000)
