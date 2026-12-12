/* Load the 4D lesson only on its two course pages. */
(function(){
  "use strict";
  let host, stop;
  async function init(){
    const next=document.querySelector("[data-training-action]");
    if(next===host) return;
    stop?.();
    host=next;
    if(!next) return;
    try{
      const {mount}=await import("./spatial/training-lesson.js");
      if(next===host && next.isConnected) stop=mount(next);
    } catch(e) {
      // The static walkthrough and its preview remain usable without modules.
      console.warn("Training lesson",e);
    }
  }
  if(typeof document$!=="undefined") document$.subscribe(init);
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
