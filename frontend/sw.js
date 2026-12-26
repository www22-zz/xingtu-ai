/* Cache only the public application shell. API responses and account data are never cached here. */
'use strict';
const CACHE='xingtu-public-shell-20261226-v25';
const RUNTIME_IMG_CACHE='xingtu-public-images-v1';
const MAX_RUNTIME_IMAGES=60;
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const response=await fetch('./',{cache:'reload'});
  if(!response.ok)throw Error('Shell unavailable');
  const html=await response.clone().text(),cache=await caches.open(CACHE);
  await cache.put(new URL('./',self.location).href,response);
  const paths=[...html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css|svg)(?:\?[^"#]*)?)"/g)].map(match=>new URL(match[1],self.location).href);
  const seenPathnames=new Set(paths.map(u=>new URL(u).pathname));
  paths.push(new URL('assets/material-symbols-outlined.woff2',self.location).href);
  paths.push(new URL('assets/earth-night.jpg',self.location).href);
  for(const course of ['operating-system','database','machine-learning','ai-agent']){
    paths.push(new URL('assets/cover-'+course+'.svg',self.location).href);
  }
  for(const path of ['book.html','css/book-page.css','js/book-page.js','css/book-opening-animation.css','js/book-opening-animation.js']){
    const url=new URL(path,self.location).href;
    if(!seenPathnames.has(new URL(url).pathname))paths.push(url);
  }
  await cache.addAll([...new Set(paths.filter(url=>new URL(url).origin===self.location.origin))]);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(name.startsWith('xueya-')||(name.startsWith('xingtu-public-shell-')&&name!==CACHE)||(name.startsWith('xingtu-public-images-')&&name!==RUNTIME_IMG_CACHE)){
      await caches.delete(name);
    }
  }
  await self.clients.claim();
})()));
async function putBoundedImage(request,response){
  const cache=await caches.open(RUNTIME_IMG_CACHE);
  await cache.put(request,response);
  const keys=await cache.keys();
  if(keys.length>MAX_RUNTIME_IMAGES){
    await Promise.all(keys.slice(0,keys.length-MAX_RUNTIME_IMAGES).map(k=>cache.delete(k)));
  }
}
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
  const navigation=request.mode==='navigate';
  const runtimeImage=/\.(?:png|jpg|jpeg|webp)$/.test(url.pathname);
  const shellAsset=/\.(?:js|css|svg|woff2?)$/.test(url.pathname);
  const navigationKey=new URL(url.pathname==='/book.html'?'book.html':'./',self.location).href;
  if(!navigation&&!shellAsset&&!runtimeImage)return;
  event.respondWith((async()=>{
    try{
      const response=await fetch(request);
      if(response.ok&&response.type!=='opaque'){
        if(runtimeImage){
          await putBoundedImage(request,response.clone());
        }else{
          const cache=await caches.open(CACHE);
          await cache.put(navigation?navigationKey:request,response.clone());
        }
      }
      return response;
    }catch(error){
      const cache=await caches.open(runtimeImage?RUNTIME_IMG_CACHE:CACHE);
      const saved=await cache.match(navigation?navigationKey:request);
      if(saved)return saved;
      throw error;
    }
  })());
});
