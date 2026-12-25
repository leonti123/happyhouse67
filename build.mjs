// Стартовые данные сервера из public/data.js
import fs from 'node:fs'
const window={};new Function('window',fs.readFileSync('public/data.js','utf8'))(window)
fs.writeFileSync('public/site.json',JSON.stringify({title:'Хэппи',price:1,brand:'Хэппи',theme:'blue',shop:window.SITE},null,1)+'\n')
