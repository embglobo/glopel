/* Sistema Globo — complemento do "A pagar" (carregado pelo orcamento/orcamento.js)
   1) parcelas dos empréstimos (abas da lista EMPREST: uma linha por parcela)
   2) quadro "Empréstimos — saldo a pagar"
   3) quadro "Contas correntes" (aba Contas_bancarias)
   Leo: dá para levar este código para dentro do index.html quando quiser; aí este arquivo e a linha no fim do orcamento.js podem sair. */
(function(){
  const EMPREST = ['BNDES_6180395','CartaoBNDES_5788'];   // abas com o calendário de parcelas de cada empréstimo
  const EMP_NOME = {'BNDES_6180395':'Empréstimo BNDES 6180395', 'CartaoBNDES_5788':'Cartão BNDES final 5788'};
  const EXTRA = [...EMPREST, 'Contas_bancarias'];
  EXTRA.forEach(a => { if (!SIS_ABAS.includes(a)) SIS_ABAS.push(a); });

  // guarda as abas extras sempre que o site lê a planilha
  const EXT = {};
  const _api = api;
  api = async function(acao, dados){
    const j = await _api(acao, dados);
    try { if (acao==='tabelas' && j && j.dados) EXTRA.forEach(a => { if (j.dados[a]) EXT[a] = objs(j.dados[a]); }); } catch(e) {}
    return j;
  };

  function empOcorr(){
    const out = [];
    EMPREST.forEach(aba => { const linhas = EXT[aba]||[]; const ct = EMP_NOME[aba] || aba.replace(/_/g,' ');
      const n = linhas.filter(p=>/^\d+$/.test(String(p.parcela).trim())).length;
      linhas.forEach(p => { let d = String(p.vencimento||'').trim(); const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d); if (br) d = br[3]+'-'+br[2]+'-'+br[1]; if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
        const k = String(p.parcela).trim(), tot = String(p.total||'').trim() || n, desc = String(p.descricao||'').trim();
        out.push({id:'emp:'+aba+':'+d+(desc?':'+desc:''), data:d, nome:ct+(desc?' — '+desc:'')+' — '+(/^\d+$/.test(k)?'parcela '+Number(k)+'/'+tot:k), cat:'Empréstimos', valor:num(p.valor_parcela), fonte:'contrato', pagoExt: /^PAG/i.test(String(p.status||'')), aba, saldoAntes: num(p.saldo_devedor_antes)}); }); });
    return out;
  }

  if (typeof CATS==='object' && !CATS['Empréstimos']) CATS['Empréstimos'] = '🏦';

  const _oc = ocorrencias;
  ocorrencias = function(de, ate){ const out = _oc(de, ate); empOcorr().forEach(o => { if (o.data>=de && o.data<=ate) out.push(o); }); return out; };

  function vSaldoEmprest(){
    const O = empOcorr(); if (!O.length) return '';
    const abas = [...new Set(O.map(o=>o.aba))];
    const LS = abas.map(a => { const r = O.filter(o=>o.aba===a && !pago(o)).sort((x,y)=>x.data<y.data?-1:1);
      const soma = r.reduce((s,o)=>s+(o.valor||0),0), prox = r[0], ult = r[r.length-1];
      const doDia = prox ? r.filter(o=>o.data===prox.data) : [];
      const proxMes = doDia.reduce((s,o)=>s+(o.valor||0),0);
      const princ = prox && prox.saldoAntes!=null ? doDia.reduce((s,o)=>s+(o.saldoAntes||0),0) : null;
      return {nome: EMP_NOME[a]||a, n:r.length, soma, prox, proxMes, ult, princ}; });
    const T = LS.reduce((s,x)=>s+x.soma,0);
    return `<h3>🏦 Empréstimos — saldo a pagar</h3>
    <div class="card" style="padding:0;margin-bottom:16px"><div class="tw"><table>
      <thead><tr><th>Empréstimo</th><th class="n">Parcelas que faltam</th><th>Próxima</th><th class="n">Valor da próxima</th><th>Última</th><th class="n">Saldo devedor (sem juros futuros)</th><th class="n">Total a pagar (parcelas)</th></tr></thead>
      <tbody>${LS.map(x=>`<tr><td><b>${esc(x.nome)}</b></td><td class="n">${x.n}</td><td>${x.prox?dBR(x.prox.data):'—'}</td><td class="n">${x.prox?brl(x.proxMes):'—'}</td><td>${x.ult?dBR(x.ult.data):'—'}</td><td class="n">${x.princ!=null?brl(x.princ):'<span class="mut">—</span>'}</td><td class="n">${brl(x.soma)}</td></tr>`).join('')}
      <tr style="font-weight:600"><td>Total</td><td class="n">${LS.reduce((s,x)=>s+x.n,0)}</td><td></td><td></td><td></td><td></td><td class="n">${brl(T)}</td></tr></tbody>
    </table></div></div>
    <p class="note" style="margin-top:-8px">Parcelas lidas das abas ${abas.map(esc).join(', ')} da planilha do site. Marcar uma parcela como paga aqui embaixo tira ela do saldo. Para quitar, peça o saldo do dia ao banco (Net Empresa › Serviços Operacionais › Saldo devedor).</p>`;
  }

  function vContasBanco(){
    const B = (EXT.Contas_bancarias||[]).filter(c=>String(c.status||'ATIVA').toUpperCase()!=='REMOVIDO'); if (!B.length) return '';
    const des = B.filter(c=>/DESATIV|ENCERR/i.test(c.situacao||'')), at = B.filter(c=>!/DESATIV|ENCERR/i.test(c.situacao||''));
    const tot = at.reduce((s,c)=>s+(num(c.saldo)||0),0), sem = at.filter(c=>num(c.saldo)==null).length;
    const quando = v => { const m = /^(\d{4})-(\d{2})-(\d{2})(.*)$/.exec(String(v||'').trim()); return m ? m[3]+'/'+m[2]+esc(m[4]) : esc(v||''); };
    return `<h3>🏛️ Contas correntes</h3>
    <div class="card" style="padding:0;margin-bottom:16px"><div class="tw"><table>
      <thead><tr><th>Banco</th><th>Empresa</th><th>Agência / conta</th><th>Uso</th><th class="n">Saldo</th><th>Atualizado</th><th>Limite</th></tr></thead>
      <tbody>${at.map(c=>{ const v = num(c.saldo); return `<tr><td><b>${esc(c.banco)}</b>${/SEM MOV/i.test(c.situacao||'')?' <span class="pill">sem movimento</span>':''}</td><td>${esc(c.empresa)}</td><td>${esc([c.agencia,c.conta].filter(Boolean).join(' / '))||'<span class="mut">a preencher</span>'}</td><td class="mut">${esc(c.uso)}</td><td class="n" style="${v!=null&&v<0?'color:var(--bad);font-weight:600':''}">${v!=null?brl(v):'<span class="mut">—</span>'}</td><td class="mut">${quando(c.saldo_em)}</td><td class="mut" style="font-size:12px">${esc(c.limite)}</td></tr>`; }).join('')}
      <tr style="font-weight:600"><td colspan="4">Total das contas ativas${sem?` <span class="mut" style="font-weight:400">(${sem} sem saldo informado)</span>`:''}</td><td class="n" style="${tot<0?'color:var(--bad)':''}">${brl(tot)}</td><td colspan="2"></td></tr></tbody>
    </table></div></div>
    ${des.length?`<p class="note" style="margin-top:-8px">Desativadas: ${des.map(c=>esc(c.banco)+(c.conta?' '+esc(c.conta):'')).join(', ')}.</p>`:''}`;
  }

  const _va = vApagar;
  vApagar = function(){
    const h = _va.apply(this, arguments);
    const extra = vContasBanco() + vSaldoEmprest();
    if (!extra || typeof h!=='string') return h;
    const i = h.indexOf('<div class="subtabs">');
    return i>=0 ? h.slice(0,i) + extra + h.slice(i) : h + extra;
  };

  // se a planilha foi lida antes deste arquivo carregar, lê de novo uma vez para trazer as abas novas
  let releu = false, tent = 0;
  const confere = setInterval(() => { tent++;
    if (REM && !EXT.Contas_bancarias && !releu) { releu = true; try { lerSis(); } catch(e) {} }
    if (releu || EXT.Contas_bancarias || tent>120) clearInterval(confere); }, 1000);
})();
