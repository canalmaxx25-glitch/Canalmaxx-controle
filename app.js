// app.js: importa CSV, popula tabela e atualiza os painéis da direita
const fileInput = document.getElementById('fileInput');
const tbody = document.querySelector('#clientsTable tbody');
const btnNew = document.getElementById('btnNew');
const modal = document.getElementById('modal');
const clientForm = document.getElementById('clientForm');
const cancelBtn = document.getElementById('cancelBtn');
const exportBtn = document.getElementById('exportBtn');
const showInactive = document.getElementById('showInactive');
const searchInput = document.getElementById('search');

let clients = [];
let editingIndex = -1;

function detectDelimiter(line){
  const commaCount = (line.match(/,/g)||[]).length;
  const semiCount = (line.match(/;/g)||[]).length;
  return semiCount > commaCount ? ';' : ',';
}

function parseCSV(text){
  const lines = text.split(/\r?\n/).filter(l=>l.trim().length>0);
  if(lines.length===0) return [];
  const delim = detectDelimiter(lines[0]);
  const headers = lines[0].split(delim).map(h=>h.trim().replace(/^"|"$/g,''));
  return lines.slice(1).map(line=>{
    const cols = [];
    let cur = '';
    let inQuotes = false;
    for(let i=0;i<line.length;i++){
      const ch = line[i];
      if(ch === '"' ) { inQuotes = !inQuotes; continue; }
      if(ch === delim && !inQuotes){ cols.push(cur); cur=''; continue; }
      cur += ch;
    }
    cols.push(cur);
    const obj = {};
    headers.forEach((h,i)=> obj[h]= (cols[i]||'').trim());
    obj.Valor = parseFloat((obj.Valor||'').replace(',', '.')) || 0;
    obj.Ativo = (String(obj.Ativo).toLowerCase()==='false' || obj.Ativo==='0') ? false : true;
    return obj;
  });
}

function render(){
  const q = (searchInput.value||'').toLowerCase();
  tbody.innerHTML = '';
  clients.forEach((c, idx)=>{
    if(!showInactive.checked && !c.Ativo) return;
    if(q && !( (c.Nome||'').toLowerCase().includes(q) || (c.Celular||'').toLowerCase().includes(q) )) return;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${c.Nome||''}</td>
      <td>${c.Celular||''}</td>
      <td>${c.Plano||''}</td>
      <td>R$ ${Number(c.Valor||0).toFixed(2)}</td>
      <td>${c.Vencimento||''}</td>
      <td>${c.Ativo ? 'Sim' : 'Não'}</td>
      <td>
        <button data-idx="${idx}" class="edit">Editar</button>
        <button data-idx="${idx}" class="del">Excluir</button>
      </td>`;
    tbody.appendChild(tr);
  });
  attachRowButtons();
  updatePanels();
  saveToStorage();
}

function attachRowButtons(){
  document.querySelectorAll('.edit').forEach(b=>{
    b.onclick = e=>{
      editingIndex = Number(e.target.dataset.idx);
      openModal(clients[editingIndex]);
    };
  });
  document.querySelectorAll('.del').forEach(b=>{
    b.onclick = e=>{
      if(!confirm('Excluir cliente?')) return;
      clients.splice(Number(e.target.dataset.idx),1);
      render();
    };
  });
}

function openModal(data){
  modal.classList.remove('hidden');
  document.getElementById('modalTitle').textContent = data ? 'Editar cliente' : 'Novo cliente';
  const form = clientForm;
  form.Nome.value = data?.Nome||'';
  form.Celular.value = data?.Celular||'';
  form.Plano.value = data?.Plano||'';
  form.Valor.value = data?.Valor||'';
  form.Vencimento.value = data?.Vencimento||'';
  form.Observacao.value = data?.Observacao||'';
  form.Ativo.value = (data ? String(data.Ativo) : 'true');
}

function closeModal(){ modal.classList.add('hidden'); editingIndex=-1; clientForm.reset(); }

clientForm.addEventListener('submit', e=>{
  e.preventDefault();
  const f = new FormData(clientForm);
  const obj = {};
  for(const [k,v] of f.entries()) obj[k]=v;
  obj.Valor = parseFloat((obj.Valor||'').toString().replace(',','.')) || 0;
  obj.Ativo = (obj.Ativo==='true');
  if(editingIndex>=0){ clients[editingIndex] = {...clients[editingIndex], ...obj}; }
  else clients.push(obj);
  closeModal();
  render();
});

cancelBtn.onclick = closeModal;
btnNew.onclick = ()=> openModal(null);

fileInput.onchange = (ev)=>{
  const file = ev.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const parsed = parseCSV(reader.result);
    if(parsed.length) clients = parsed;
    render();
  };
  reader.readAsText(file,'UTF-8');
};

exportBtn.onclick = ()=>{
  if(clients.length===0){ alert('Nenhum registro para exportar'); return; }
  const headers = Object.keys(clients[0]||{Nome:'Nome',Celular:'Celular',Plano:'Plano',Valor:'Valor',Vencimento:'Vencimento',Ativo:'Ativo'});
  const rows = [headers.join(',')].concat(clients.map(c=> headers.map(h=>{
    let v = c[h]===undefined ? '' : String(c[h]);
    if(v.includes(',') || v.includes('"') || v.includes('\n')) v = `"${v.replace(/"/g,'""')}"`;
    return v;
  }).join(',')));
  const blob = new Blob([rows.join('\n')], {type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'clients_export.csv'; a.click();
  URL.revokeObjectURL(url);
};

function saveToStorage(){ localStorage.setItem('canalmaxx_clients_v1', JSON.stringify(clients)); }
function loadFromStorage(){
  const v = localStorage.getItem('canalmaxx_clients_v1');
  if(v) try{ clients = JSON.parse(v) }catch(e){}
}
searchInput.oninput = render;
showInactive.onchange = render;

function updatePanels(){
  const ativos = clients.filter(c=>c.Ativo).length;
  const inativos = clients.filter(c=>!c.Ativo).length;
  const total = clients.reduce((s,c)=>s+(Number(c.Valor||0)),0);
  document.getElementById('panelCount1').textContent = ativos;
  document.getElementById('panelCount2').textContent = inativos;
  document.getElementById('faturamento').textContent = total.toFixed(2);
  document.getElementById('mensal').textContent = (clients.find(c=>c.Plano && c.Plano.toLowerCase().includes('mensal'))?.Valor || 0).toFixed(2);
  const today = new Date();
  document.getElementById('hoje').textContent = today.toLocaleDateString();
  const first = clients[0];
  if(first && first.Vencimento){
    const ven = new Date(first.Vencimento);
    document.getElementById('vencimento').textContent = ven.toLocaleDateString();
    const diffDays = Math.ceil((ven - today)/(1000*60*60*24));
    document.getElementById('diff').textContent = diffDays + ' dias';
    document.getElementById('calcTotal').textContent = 'R$ ' + ((diffDays * 1) + (Number(first.Valor||0))).toFixed(2);
  } else {
    document.getElementById('vencimento').textContent = '-';
    document.getElementById('diff').textContent = '-';
    document.getElementById('calcTotal').textContent = 'R$ 0.00';
  }
}

window.addEventListener('load', ()=>{
  loadFromStorage();
  render();
});