/* Keep the interactive course lazy. The Markdown lesson is independent of JS. */
(function(){
  "use strict";
  let root,stop;
  async function init() {
    const next=document.querySelector("[data-pretraining]");
    if(next===root) return;
    stop?.();stop=null;root=next;
    if(!next) return;
    try {
      const {mount}=await import("./spatial/pretrain-lab.js");
      if(root===next && next.isConnected) stop=mount(root);
    } catch(error) {console.warn("Pre-training lab",error);}
  }
  if(typeof document$!=="undefined") document$.subscribe(init);
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
