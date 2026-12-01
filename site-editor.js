const client=supabase.createClient(STORE_CONFIG.SUPABASE_URL,STORE_CONFIG.SUPABASE_ANON_KEY);
const form=document.querySelector("#site-form"), msg=document.querySelector("#save-message");
const defaults={
 hero:{eyebrow:"ПРИКРАСИ РУЧНОЇ РОБОТИ",title:"Прикраси з характером",text:"Авторські вироби з натурального каміння та срібла",button:"ПЕРЕГЛЯНУТИ КАТАЛОГ",image:""},
 featured:{title:"Обрані прикраси",text:"Добірка виробів LUNÉ",product_ids:[]},
 collections:{title:"Колекції",text:"Прикраси, об’єднані спільною ідеєю.",items:[{title:"Колекція 01",text:"",image:""},{title:"Колекція 02",text:"",image:""}]},
 philosophy:{eyebrow:"НАША ФІЛОСОФІЯ",title:"Кожна прикраса має власний характер",text:"Натуральне каміння, ретельно підібрані матеріали та ручна робота.",image:"",button:"БІЛЬШЕ ПРО LUNÉ"},
 cta:{title:"Знайдіть свою прикрасу",text:"Перегляньте каталог авторських виробів LUNÉ",button:"ПЕРЕЙТИ ДО КАТАЛОГУ"},
 footer:{text:"Авторські прикраси ручної роботи",instagram:""}
};
const defaultTheme={headingFont:"Cormorant Garamond",bodyFont:"Montserrat",background:"#FAF9F6",text:"#222222",muted:"#666666",button:"#292929",buttonText:"#FFFFFF",soft:"#EFEDE8",line:"#E5E5E5"};
let content=structuredClone(defaults),theme={...defaultTheme};
let originalImages={hero:"",philosophy:"",collection0:"",collection1:""};
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));}
function field(name){return [...form.querySelectorAll("[name]")].find(el=>el.getAttribute("name")===name)||null;}
function setVal(name,value){const el=field(name);if(!el)return;const v=value??"";try{el.value=v;}catch(e){} if(el.type==="color" && /^#[0-9a-fA-F]{6}$/.test(v)) el.setAttribute("value",v);}
function getVal(name){const el=field(name);return el?el.value:"";}
function fieldEl(name){return field(name);}
function hydrate(){
 for(const k of ["hero","featured","philosophy","cta","footer"]) for(const [f,v] of Object.entries(content[k]||{})){if(f!=="product_ids"&&f!=="image")setVal(`${k}.${f}`,v);}
 setVal("collections.title",content.collections.title);setVal("collections.text",content.collections.text);
 for(let i=0;i<2;i++){const x=content.collections.items?.[i]||{};setVal(`collections.item${i}.title`,x.title);setVal(`collections.item${i}.text`,x.text);}
 for(const [k,v] of Object.entries(theme))setVal(`theme.${k}`,v);
 for(const [key,id] of Object.entries({hero:"hero-image-status",philosophy:"philosophy-image-status",collection0:"collection0-image-status",collection1:"collection1-image-status"})){
  document.getElementById(id).textContent=originalImages[key]?"Фото завантажене. Можна замінити.":"Фото ще не додано.";
 }
 updatePreview();
}
function readForm(){
 const c=structuredClone(content);
 for(const k of ["hero","featured","philosophy","cta","footer"]){
  for(const f of Object.keys(c[k])) if(f!=="image"&&f!=="product_ids")c[k][f]=getVal(`${k}.${f}`);
 }
 c.collections.title=getVal("collections.title");c.collections.text=getVal("collections.text");
 c.collections.items=[0,1].map(i=>({title:getVal(`collections.item${i}.title`),text:getVal(`collections.item${i}.text`),image:c.collections.items?.[i]?.image||""}));
 const selected=[...document.querySelector("#featured-products").selectedOptions].map(o=>o.value);
 c.featured.product_ids=selected;
 const t={};for(const k of Object.keys(defaultTheme))t[k]=getVal(`theme.${k}`)||defaultTheme[k];
 return {c,t};
}
function updatePreview(){
 const {c,t}=readForm();
 document.querySelector("#preview-eyebrow").textContent=c.hero.eyebrow;
 document.querySelector("#preview-title").textContent=c.hero.title;
 document.querySelector("#preview-text").textContent=c.hero.text;
 document.querySelector("#preview-button").textContent=c.hero.button;
 const preview=document.querySelector(".editor-preview");
 preview.style.backgroundColor=t.background;
 preview.style.color=t.text;
 preview.style.setProperty("--preview-bg",t.background);preview.style.setProperty("--preview-text",t.text);
 preview.style.setProperty("--preview-button",t.button);preview.style.setProperty("--preview-button-text",t.buttonText);
 preview.style.setProperty("--preview-heading",`"${t.headingFont}", Georgia, serif`);
 preview.style.setProperty("--preview-body",`"${t.bodyFont}", Arial, sans-serif`);
 const image=document.querySelector("#preview-image");
 if(c.hero.image){image.src=c.hero.image;image.hidden=false;image.style.display="block";}
 else {image.removeAttribute("src");image.hidden=true;image.style.display="none";}
 document.querySelector(".editor-preview-head").style.backgroundColor=t.background;
 document.querySelector(".editor-preview-hero").style.backgroundColor=t.background;
 document.querySelector(".editor-preview-hero").style.color=t.text;
 document.querySelector(".editor-preview-logo").style.color=t.text;
 document.querySelector(".editor-preview-nav").style.color=t.text;
 document.querySelector(".editor-preview-note").style.color=t.muted;
 document.querySelector(".editor-preview-button").style.backgroundColor=t.button;
 document.querySelector(".editor-preview-button").style.color=t.buttonText;
}
async function upload(file){
 if(!file)return null;
 if(file.size>8*1024*1024)throw new Error("Максимальний розмір фото 8 МБ.");
 if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Дозволені JPG, PNG або WebP.");
 const ext=file.type.split("/")[1].replace("jpeg","jpg"),path=`site/${crypto.randomUUID()}.${ext}`;
 const {error}=await client.storage.from("product-images").upload(path,file,{upsert:false,contentType:file.type});
 if(error)throw error;
 return client.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}
async function loadProducts(){
 const {data,error}=await client.from("products").select("id,name,available").order("created_at",{ascending:false});
 const sel=document.querySelector("#featured-products");
 if(error){sel.innerHTML='<option>Не вдалося завантажити товари</option>';return;}
 sel.innerHTML=(data||[]).map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.available?"":" (неактивний)"}</option>`).join("");
}
async function loadSettings(){
 msg.textContent="Завантажуємо налаштування…";
 const {data,error}=await client.from("site_settings").select("content,theme").eq("id",1).maybeSingle();
 if(error){msg.textContent="Не вдалося завантажити налаштування: "+(error.message||"перевір SQL та доступ до таблиці site_settings");return;}
 content={...structuredClone(defaults),...(data?.content||{})};
 for(const k of ["hero","featured","collections","philosophy","cta","footer"])content[k]={...defaults[k],...(data?.content?.[k]||{})};
 content.collections.items=data?.content?.collections?.items||defaults.collections.items;
 theme={...defaultTheme,...(data?.theme||{})};
 for(const k of Object.keys(defaultTheme)){if(!theme[k])theme[k]=defaultTheme[k];}
 for(const k of ["background","text","muted","button","buttonText","soft","line"]){if(!/^#[0-9a-fA-F]{6}$/.test(theme[k]))theme[k]=defaultTheme[k];}
 originalImages={hero:content.hero.image||"",philosophy:content.philosophy.image||"",collection0:content.collections.items[0]?.image||"",collection1:content.collections.items[1]?.image||""};
 await loadProducts();
 for(const opt of document.querySelector("#featured-products").options) opt.selected=(content.featured.product_ids||[]).map(String).includes(String(opt.value));
 hydrate();
 msg.textContent="Налаштування завантажено. Зміни можна переглядати праворуч.";
}
async function session(){
 const {data,error}=await client.auth.getSession();
 if(error){document.querySelector("#login-message").textContent="Не вдалося перевірити сесію: "+error.message;return;}
 if(data.session){
  document.querySelector("#login-panel").classList.add("hidden");
  document.querySelector("#dashboard").classList.remove("hidden");
  document.querySelector("#logout-button").classList.remove("hidden");
  await loadSettings();
 }
}
document.querySelector("#login-form").addEventListener("submit",async e=>{
 e.preventDefault();const fd=new FormData(e.currentTarget);document.querySelector("#login-message").textContent="Перевіряємо дані…";
 const {error}=await client.auth.signInWithPassword({email:fd.get("email"),password:fd.get("password")});
 if(error){document.querySelector("#login-message").textContent="Не вдалося увійти. Перевір email і пароль.";return;}
 await session();
});
document.querySelector("#logout-button").addEventListener("click",async()=>{await client.auth.signOut();location.reload();});
form.addEventListener("input",updatePreview);
form.addEventListener("change",updatePreview);
form.querySelectorAll("input,textarea,select").forEach(el=>{
 el.addEventListener("input",updatePreview);
 el.addEventListener("change",updatePreview);
});
document.querySelector("#reload-settings").addEventListener("click",loadSettings);
for(const [id,p] of Object.entries({
 "palette-ivory":{background:"#FAF9F6",text:"#222222",muted:"#666666",button:"#292929",buttonText:"#FFFFFF",soft:"#EFEDE8",line:"#E5E5E5"},
 "palette-dark":{background:"#171717",text:"#F4F1EB",muted:"#B8B4AD",button:"#D7D0C4",buttonText:"#171717",soft:"#292929",line:"#414141"},
 "palette-earth":{background:"#F1E8DD",text:"#514238",muted:"#806D5C",button:"#514238",buttonText:"#FFFFFF",soft:"#E5D8CA",line:"#D4C2B1"},
 "palette-cool":{background:"#F4F4F2",text:"#353B3C",muted:"#737A7B",button:"#353B3C",buttonText:"#FFFFFF",soft:"#E4E7E6",line:"#D5D9D8"}
})){
 document.getElementById(id).addEventListener("click",()=>{for(const [k,v] of Object.entries(p))setVal(`theme.${k}`,v);updatePreview();});
}
form.addEventListener("submit",async e=>{
 e.preventDefault();const submit=form.querySelector('button[type="submit"]');submit.disabled=true;msg.textContent="Зберігаємо налаштування…";
 try{
  const {c,t}=readForm();
  const uploads=[
   ["hero.image","hero","hero.image"],["philosophy.image","philosophy","philosophy.image"],
   ["collections.item0.image","collection0","collections.item0.image"],["collections.item1.image","collection1","collections.item1.image"]
  ];
  for(const [field,key,path] of uploads){
   const file=fieldEl(field)?.files?.[0] || null;
   if(file){const url=await upload(file);if(key.startsWith("collection")){const i=Number(key.slice(-1));c.collections.items[i].image=url;}else c[key].image=url;}
   else if(key==="hero"||key==="philosophy")c[key].image=originalImages[key];
   else c.collections.items[Number(key.slice(-1))].image=originalImages[key];
  }
  const {data:sessionData}=await client.auth.getSession();
  if(!sessionData.session)throw new Error("Сесія завершилася. Увійди в панель повторно.");
  const {error}=await client.from("site_settings").upsert({id:1,content:c,theme:t,updated_at:new Date().toISOString()},{onConflict:"id"});
  if(error)throw new Error(error.message+ (error.code?` (код ${error.code})`:""));
  content=c;theme=t;originalImages={hero:c.hero.image,philosophy:c.philosophy.image,collection0:c.collections.items[0].image,collection1:c.collections.items[1].image};
  hydrate();msg.textContent="Зміни опубліковано. Загальний стиль застосовується до всіх сторінок; контент головної оновлено.";
 }catch(err){console.error(err);msg.textContent="Помилка: "+(err.message||"не вдалося зберегти");}
 finally{submit.disabled=false;}
});
session();
