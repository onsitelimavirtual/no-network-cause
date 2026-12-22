/* No Network Cause — Lote 1 integração ILS ↔ NNC: pacote de evidência 1.0 */
(()=>{'use strict';
// Validação do pacote de evidência ILS ↔ NNC (schema 1.0) — tudo-ou-nada.
function validateEvidencePackage(pkg, byteSize) {
  const fail = m => { throw new Error(m); };
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const str = (v, name, max) => { if (typeof v !== 'string' || !v.trim()) fail(name + ': texto obrigatório.'); if (max && v.length > max) fail(name + ': excede ' + max + ' caracteres.'); };
  const optStr = (v, name, max) => { if (v != null && (typeof v !== 'string' || (max && v.length > max))) fail(name + ': texto inválido.'); };
  const iso = (v, name) => { if (typeof v !== 'string' || Number.isNaN(Date.parse(v))) fail(name + ': data/hora ISO inválida.'); };
  if (byteSize != null && byteSize > 5 * 1024 * 1024) fail('Arquivo maior que 5 MB.');
  if (!isObj(pkg)) fail('Pacote deve ser um objeto JSON.');
  if (pkg.schema !== 'ils-nnc-evidence') fail('schema deve ser "ils-nnc-evidence".');
  const ver = String(pkg.schema_version || '');
  if (!/^1\.\d+$/.test(ver)) fail('schema_version não suportada: ' + (ver || '(ausente)') + '. Esperado 1.x.');
  str(pkg.package_id, 'package_id', 100);
  iso(pkg.created_at, 'created_at');
  if (!isObj(pkg.origin) || !['ils', 'nnc'].includes(pkg.origin.system)) fail('origin.system deve ser "ils" ou "nnc".');
  optStr(pkg.origin.version, 'origin.version', 30);
  if (!isObj(pkg.case)) fail('case: objeto obrigatório.');
  str(pkg.case.case_id, 'case.case_id', 100);
  str(pkg.case.title, 'case.title', 200);
  optStr(pkg.case.organization, 'case.organization', 200);
  if (pkg.case.status != null && !['open', 'in_progress', 'resolved', 'closed'].includes(pkg.case.status)) fail('case.status inválido.');
  if (pkg.case.opened_at != null) iso(pkg.case.opened_at, 'case.opened_at');
  if (pkg.case.location != null) {
    const loc = pkg.case.location;
    if (!isObj(loc)) fail('case.location: objeto inválido.');
    optStr(loc.label, 'case.location.label', 200);
    optStr(loc.municipality, 'case.location.municipality', 120);
    optStr(loc.uf, 'case.location.uf', 2);
    for (const [k, min, max] of [['lat_rounded', -90, 90], ['lng_rounded', -180, 180]]) {
      if (loc[k] == null) continue;
      if (typeof loc[k] !== 'number' || !Number.isFinite(loc[k]) || loc[k] < min || loc[k] > max) fail('case.location.' + k + ': número fora do limite.');
      const dec = (String(loc[k]).split('.')[1] || '').replace(/e.*$/i, '').length;
      if (dec > 3) fail('case.location.' + k + ': coordenada com mais de 3 casas decimais não é aceita.');
    }
    if ((loc.lat_rounded == null) !== (loc.lng_rounded == null)) fail('case.location: latitude e longitude devem vir juntas ou nenhuma.');
  }
  const ids = new Set();
  const regId = (id, name) => { str(id, name, 120); if (ids.has(id)) fail(name + ': ID duplicado no pacote: ' + id); ids.add(id); };
  if (!Array.isArray(pkg.measurements)) fail('measurements: lista obrigatória (pode ser vazia).');
  if (!Array.isArray(pkg.field_checks)) fail('field_checks: lista obrigatória (pode ser vazia).');
  if (pkg.measurements.length > 10000) fail('measurements: mais de 10.000 itens.');
  if (pkg.field_checks.length > 10000) fail('field_checks: mais de 10.000 itens.');
  pkg.measurements.forEach((m, i) => {
    const n = 'measurements[' + i + ']';
    if (!isObj(m)) fail(n + ': objeto inválido.');
    regId(m.id, n + '.id');
    iso(m.taken_at, n + '.taken_at');
    if (!['latency', 'download', 'upload', 'http_probe', 'rssi', 'snr'].includes(m.kind)) fail(n + '.kind inválido.');
    if (typeof m.value !== 'number' || !Number.isFinite(m.value)) fail(n + '.value: número obrigatório.');
    if (!['ms', 'mbps', 'dbm', 'db'].includes(m.unit)) fail(n + '.unit inválida.');
    optStr(m.method, n + '.method', 200);
    optStr(m.label, n + '.label', 120);
    optStr(m.limitations, n + '.limitations', 300);
  });
  pkg.field_checks.forEach((c, i) => {
    const n = 'field_checks[' + i + ']';
    if (!isObj(c)) fail(n + ': objeto inválido.');
    regId(c.id, n + '.id');
    iso(c.checked_at, n + '.checked_at');
    if (!['confirmed', 'problem', 'inconclusive'].includes(c.result)) fail(n + '.result inválido.');
    optStr(c.note, n + '.note', 500);
  });
  if (pkg.diagnosis != null) {
    const d = pkg.diagnosis;
    if (!isObj(d)) fail('diagnosis: objeto inválido.');
    optStr(d.probable_cause, 'diagnosis.probable_cause', 500);
    optStr(d.recommended_action, 'diagnosis.recommended_action', 500);
    if (d.confidence != null && !['low', 'medium', 'high'].includes(d.confidence)) fail('diagnosis.confidence inválida.');
    if (d.diagnosed_at != null) iso(d.diagnosed_at, 'diagnosis.diagnosed_at');
    if (d.diagnosed_by != null && !['nnc', 'manual'].includes(d.diagnosed_by)) fail('diagnosis.diagnosed_by inválido.');
    if (d.evidence_refs != null) {
      if (!Array.isArray(d.evidence_refs) || d.evidence_refs.length > 10000) fail('diagnosis.evidence_refs: lista inválida.');
      d.evidence_refs.forEach((r, i) => { if (typeof r !== 'string' || !ids.has(r)) fail('diagnosis.evidence_refs[' + i + ']: referência inexistente no pacote.'); });
    }
  }
  if (pkg.before_after != null) {
    const b = pkg.before_after;
    if (!isObj(b)) fail('before_after: objeto inválido.');
    for (const k of ['before_measurement_ids', 'after_measurement_ids']) {
      if (b[k] == null) continue;
      if (!Array.isArray(b[k])) fail('before_after.' + k + ': lista inválida.');
      b[k].forEach((r, i) => { if (typeof r !== 'string' || !ids.has(r)) fail('before_after.' + k + '[' + i + ']: referência inexistente.'); });
    }
    optStr(b.conclusion, 'before_after.conclusion', 500);
  }
  return pkg;
}

const $=id=>document.getElementById(id);
const KEY='noc-operations-v22';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function readData(){try{const x=JSON.parse(localStorage.getItem(KEY)||'null');return x&&Array.isArray(x.telemetry)&&Array.isArray(x.tickets)&&Array.isArray(x.comparisons)?x:{telemetry:[],tickets:[],comparisons:[]}}catch{return{telemetry:[],tickets:[],comparisons:[]}}}
function writeData(d){localStorage.setItem(KEY,JSON.stringify(d));}
function status(m){const el=$('nncEvidenceStatus');if(el)el.textContent=m;}
function importedTickets(){return readData().tickets.filter(t=>t.case_id&&t.evidence_package);}
function renderEvidence(){
 const host=$('nncEvidenceList');if(!host)return;
 const tickets=importedTickets();
 if(!tickets.length){host.innerHTML='<p class="muted">Nenhum pacote do ILS importado ainda.</p>';return;}
 host.innerHTML=tickets.map(t=>{
  const p=t.evidence_package;
  const ms=p.measurements.map(m=>'<li>'+esc(m.kind)+' '+esc(m.value)+' '+esc(m.unit)+' · '+esc(new Date(m.taken_at).toLocaleString('pt-BR'))+(m.label?' · '+esc(m.label):'')+(m.method?'<br><span class="tiny muted">'+esc(m.method)+(m.limitations?' '+esc(m.limitations):'')+'</span>':'')+'</li>').join('');
  const fs=p.field_checks.map(c=>'<li>'+esc({confirmed:'Confirmado em campo',problem:'Problema relatado',inconclusive:'Inconclusivo'}[c.result]||c.result)+' · '+esc(new Date(c.checked_at).toLocaleString('pt-BR'))+(c.note?' — '+esc(c.note):'')+'</li>').join('');
  const d=p.diagnosis||{};
  return '<div class="logline"><b>'+esc(t.title)+'</b> · <span class="pill">caso '+esc(t.case_id)+'</span>'+
   '<p class="tiny muted">'+esc(p.case.location?.label||'')+' · chamado '+esc(t.status)+' · '+p.measurements.length+' medição(ões), '+p.field_checks.length+' verificação(ões)</p>'+
   (ms?'<b>Medições importadas</b><ul>'+ms+'</ul>':'<p class="tiny muted">Sem medições no pacote.</p>')+
   (fs?'<b>Verificações de campo</b><ul>'+fs+'</ul>':'')+
   '<label>Causa provável<input id="diag-cause-'+esc(t.case_id)+'" maxlength="500" value="'+esc(d.probable_cause||'')+'" placeholder="Ex.: saturação do enlace no horário de pico"></label>'+
   '<label>Confiança (não é probabilidade)<select id="diag-conf-'+esc(t.case_id)+'">'+
   [['','Não informada'],['low','Baixa'],['medium','Média'],['high','Alta']].map(([v,l])=>'<option value="'+v+'"'+(d.confidence===v?' selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
   '<label>Ação recomendada<input id="diag-action-'+esc(t.case_id)+'" maxlength="500" value="'+esc(d.recommended_action||'')+'" placeholder="Ex.: ampliar enlace e remediar em 7 dias"></label>'+
   '<div class="actions"><button type="button" data-nnc-return="'+esc(t.case_id)+'">Exportar retorno para o ILS</button></div></div>';
 }).join('');
}
async function importPackage(){
 const f=$('nncEvidenceFile')?.files[0];
 if(!f){status('Selecione o arquivo do pacote exportado pelo ILS.');return;}
 try{
  if(f.size>5*1024*1024)throw new Error('Arquivo maior que 5 MB.');
  const pkg=validateEvidencePackage(JSON.parse(await f.text()),f.size);
  const data=readData();
  const idx=data.tickets.findIndex(t=>t.case_id===pkg.case.case_id);
  const ticket={id:idx>=0?data.tickets[idx].id:'ils-'+pkg.case.case_id,
   title:pkg.case.title.slice(0,120),
   sector:(pkg.case.location?.label||'').slice(0,100),
   priority:idx>=0?data.tickets[idx].priority:'Média',
   owner:idx>=0?data.tickets[idx].owner:'',
   description:'Caso importado do ILS ('+pkg.measurements.length+' medições, '+pkg.field_checks.length+' verificações).',
   status:idx>=0?data.tickets[idx].status:'Aberto',
   created_at:idx>=0?data.tickets[idx].created_at:(pkg.case.opened_at||new Date().toISOString()),
   case_id:pkg.case.case_id,evidence_package:pkg};
  if(idx>=0)data.tickets[idx]=ticket;else data.tickets.push(ticket);
  writeData(data);
  renderEvidence();
  status((idx>=0?'Chamado atualizado':'Chamado criado')+' para o caso '+pkg.case.case_id+'. Recarregue a página se a lista de chamados não atualizar. Preencha o diagnóstico e exporte o retorno.');
 }catch(e){status('Importação cancelada; nada foi gravado. '+e.message);}
}
function exportReturn(caseId){
 const data=readData();
 const idx=data.tickets.findIndex(t=>t.case_id===caseId);
 if(idx<0){status('Chamado não encontrado.');return;}
 const cause=$('diag-cause-'+caseId)?.value.trim()||'';
 const action=$('diag-action-'+caseId)?.value.trim()||'';
 const conf=$('diag-conf-'+caseId)?.value||'';
 if(!cause){status('Informe a causa provável antes de exportar o retorno.');return;}
 const pkg=JSON.parse(JSON.stringify(data.tickets[idx].evidence_package));
 pkg.package_id=(crypto&&crypto.randomUUID)?crypto.randomUUID():'pkg-'+Date.now();
 pkg.created_at=new Date().toISOString();
 pkg.origin={system:'nnc',version:(globalThis.NNC_VERSION||'')};
 pkg.diagnosis={probable_cause:cause,confidence:conf||null,
  evidence_refs:[...pkg.measurements.map(m=>m.id),...pkg.field_checks.map(c=>c.id)],
  recommended_action:action,diagnosed_at:new Date().toISOString(),diagnosed_by:'nnc'};
 try{
  validateEvidencePackage(pkg,null);
  data.tickets[idx].evidence_package=pkg;
  writeData(data);
  const blob=new Blob([JSON.stringify(pkg,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='nnc-retorno-'+caseId.replace(/[^a-zA-Z0-9_-]/g,'-')+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  status('Retorno exportado. Envie o arquivo para importar no ILS (Relatórios → Integração).');
 }catch(e){status('Não foi possível exportar: '+e.message);}
}
function init(){
 if(!$('nncEvidenceImport'))return;
 $('nncEvidenceImport').addEventListener('click',importPackage);
 $('nncEvidenceList')?.addEventListener('click',e=>{
  const btn=e.target.closest('[data-nnc-return]');
  if(btn)exportReturn(btn.dataset.nncReturn);
 });
 renderEvidence();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
