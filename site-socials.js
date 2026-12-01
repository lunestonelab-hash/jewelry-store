(function(){
  const target=document.getElementById("header-socials");
  if(!target || !window.supabase || !window.STORE_CONFIG) return;
  const db=window.supabase.createClient(STORE_CONFIG.SUPABASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY);
  const instagramIcon='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="4.1" stroke="currentColor" stroke-width="1.7"/><circle cx="17.6" cy="6.7" r="1.1" fill="currentColor"/></svg>';
  db.from("site_settings").select("content").eq("id",1).maybeSingle().then(({data,error})=>{
    if(error){console.warn("Не вдалося завантажити соціальні посилання",error);return;}
    const url=data?.content?.footer?.instagram;
    if(!url) return;
    const a=document.createElement("a"); a.href=url; a.target="_blank"; a.rel="noopener noreferrer"; a.setAttribute("aria-label","Instagram LUNÉ"); a.title="Instagram"; a.innerHTML=instagramIcon; target.appendChild(a);
  });
})();
