const db = supabase.createClient(STORE_CONFIG.SUPABASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY);
const home = document.querySelector("#home-content");
const defaults = {
  hero:{eyebrow:"ПРИКРАСИ РУЧНОЇ РОБОТИ",title:"Прикраси з характером",text:"Авторські вироби з натурального каміння та срібла",button:"ПЕРЕГЛЯНУТИ КАТАЛОГ",image:""},
  featured:{title:"Обрані прикраси",text:"Добірка виробів LUNÉ",product_ids:[]},
  collections:{title:"Колекції",text:"Прикраси, об’єднані спільною ідеєю.",items:[{title:"Колекція 01",text:"",image:""},{title:"Колекція 02",text:"",image:""}]},
  philosophy:{eyebrow:"НАША ФІЛОСОФІЯ",title:"Кожна прикраса має власний характер",text:"Натуральне каміння, ретельно підібрані матеріали та ручна робота.",image:"",button:"БІЛЬШЕ ПРО LUNÉ"},
  cta:{title:"Знайдіть свою прикрасу",text:"Перегляньте каталог авторських виробів LUNÉ",button:"ПЕРЕЙТИ ДО КАТАЛОГУ"},
  footer:{text:"Авторські прикраси ручної роботи",instagram:""}
};
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));}
function money(v){return new Intl.NumberFormat("uk-UA").format(Number(v)||0)+" грн";}
function applyTheme(t={}){
 const root=document.documentElement;
 root.style.setProperty("--page-bg",t.background||"#FAF9F6");
 root.style.setProperty("--text-color",t.text||"#222222");
 root.style.setProperty("--muted-text",t.muted||"#666666");
 root.style.setProperty("--button-bg",t.button||"#292929");
 root.style.setProperty("--button-text",t.buttonText||"#FFFFFF");
 root.style.setProperty("--soft-bg",t.soft||"#EFede8");
 root.style.setProperty("--line-color",t.line||"#E5E5E5");
 const heading=t.headingFont||"Cormorant Garamond", body=t.bodyFont||"Montserrat";
 root.style.setProperty("--heading-font",`"${heading}", Georgia, serif`);
 root.style.setProperty("--body-font",`"${body}", Arial, sans-serif`);
 const fonts=["Cormorant Garamond","Montserrat","Playfair Display","Inter","Lato"];
 const link=document.createElement("link");link.rel="stylesheet";
 link.href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=Montserrat:wght@400;500;600&family=Playfair+Display:wght@400;500&family=Inter:wght@400;500;600&family=Lato:wght@400;500;600&display=swap";
 document.head.appendChild(link);
}
async function render(){
 document.querySelector("#year").textContent=new Date().getFullYear();
 let content=defaults, theme={};
 try{
  const {data,error}=await db.from("site_settings").select("content,theme").eq("id",1).maybeSingle();
  if(!error&&data){content={...defaults,...(data.content||{})};theme=data.theme||{};}
 }catch(e){console.warn("Site settings unavailable",e);}
 applyTheme(theme);
 let products=[];
 try{
  const {data}=await db.from("products").select("id,name,price,image_url,available").eq("available",true).order("created_at",{ascending:false});
  products=data||[];
 }catch(e){}
 const wanted=(content.featured.product_ids||[]);
 const selected=wanted.length? wanted.map(id=>products.find(p=>String(p.id)===String(id))).filter(Boolean).slice(0,3):products.slice(0,3);
 const productHtml=selected.length?selected.map(p=>`<article class="featured-card"><a href="catalog.html"><img src="${esc(p.image_url||"")}" alt="${esc(p.name)}" loading="lazy"></a><h3>${esc(p.name)}</h3><p>${money(p.price)}</p></article>`).join(""):'<p class="muted">Додайте товари до каталогу, щоб показати їх тут.</p>';
 const c=content.collections.items||[];
 const collectionHtml=c.map(x=>`<article class="collection-tile">${x.image?`<img src="${esc(x.image)}" alt="${esc(x.title)}" loading="lazy">`:`<div class="empty-state">Фото колекції</div>`}<h3>${esc(x.title)}</h3>${x.text?`<p>${esc(x.text)}</p>`:""}</article>`).join("");
 const h=content.hero,f=content.featured,ph=content.philosophy,cta=content.cta,foot=content.footer;
 home.innerHTML=`
 <section class="site-hero">${h.image?`<img class="hero-image" src="${esc(h.image)}" alt="Прикраси LUNÉ">`:""}<p class="eyebrow">${esc(h.eyebrow)}</p><h1>${esc(h.title)}</h1><p class="hero-copy">${esc(h.text)}</p><a class="site-button" href="catalog.html">${esc(h.button)}</a></section>
 <section class="site-section"><h2>${esc(f.title)}</h2><p class="section-intro">${esc(f.text)}</p><div class="featured-grid">${productHtml}</div><p><a href="catalog.html">УСІ ПРИКРАСИ →</a></p></section>
 <section class="site-section"><h2>${esc(content.collections.title)}</h2><p class="section-intro">${esc(content.collections.text)}</p><div class="collection-grid">${collectionHtml}</div></section>
 <section class="site-section"><div class="philosophy-grid">${ph.image?`<img src="${esc(ph.image)}" alt="Майстерня LUNÉ" loading="lazy">`:`<div class="empty-state">Фото деталей або процесу</div>`}<div><p class="eyebrow">${esc(ph.eyebrow)}</p><h2>${esc(ph.title)}</h2><p>${esc(ph.text)}</p><a href="about.html">${esc(ph.button)}</a></div></div></section>
 <section class="site-cta"><h2>${esc(cta.title)}</h2><p>${esc(cta.text)}</p><a href="catalog.html">${esc(cta.button)}</a></section>`;
 document.querySelector(".site-footer").innerHTML=`<div class="footer-brand">L U N É</div><p>${esc(foot.text)}</p>${foot.instagram?`<p><a href="${esc(foot.instagram)}" target="_blank" rel="noopener">Instagram</a></p>`:""}<p>© ${new Date().getFullYear()} LUNÉ</p>`;
}
render();
