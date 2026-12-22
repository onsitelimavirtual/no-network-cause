/* Fonte única da versão do No Network Cause. Todos os relatórios, títulos e
   documentos gerados leem daqui — não repetir a versão em outros arquivos. */
self.NNC_VERSION='5.5.1';
if(typeof document!=='undefined'){
 const apply=()=>{document.title='No Network Cause '+self.NNC_VERSION+' — Inteligência de Dados';document.querySelectorAll('[data-nnc-version]').forEach(el=>{el.textContent=self.NNC_VERSION});};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apply);else apply();
}
