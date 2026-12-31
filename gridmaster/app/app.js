// SPDX-License-Identifier: MIT
import { iniciar, dados, el, copiar, glossar, falha } from '../../js/core/ui.js';
import { gerarQuestao, emitir, radar, SEMENTES } from '../engine/engine.js';
import { montarSimulador } from './simulador.js';

const $ = (id) => document.getElementById(id);
const aleatorio = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

function jogar(missao, catalogo, opts = {}) {
  const semente = opts.sementeFixa ? Number(opts.sementeFixa) : 1 + aleatorio(SEMENTES);
  const q = gerarQuestao(missao, semente);
  const erros = [];
  let dica = false;
  const painel = $('jogo');
  const retorno = el('p', { role: 'alert' });
  const trilhaTag = opts.trilha ? ` · ${opts.trilha.titulo} (${opts.indice + 1}/${opts.trilha.missoes.length})` : '';
  const cartao = el('div', { class: 'card' },
    el('span', { class: 'tag' }, `${catalogo[missao.cartucho]} · ${missao.pmm}${trilhaTag}`),
    el('h2', {}, missao.titulo),
    el('p', { class: 'muted' }, `Semente: #${semente}${opts.sementeFixa ? ' (fixa da turma)' : ' (aleatória)'}`)
  );
  const passo = el('div');
  cartao.append(passo, retorno);
  painel.replaceChildren(cartao);
  painel.hidden = false;

  const alternativas = (lista, escolher) => el('div', { class: 'opcoes' }, lista.map((o) => el('button', { type: 'button', class: 'btn', onclick: (e) => escolher(o, e.currentTarget) }, o.texto)));
  const errar = (codigo, botao, mensagem) => {
    erros.push(codigo);
    botao.disabled = true;
    retorno.textContent = mensagem;
  };

  function seguranca() {
    passo.replaceChildren(el('h3', {}, 'Passo 1 de 2: segurança'), el('p', {}, missao.seguranca.pergunta),
      alternativas(q.seguranca, (o, b) => (o.erro ? errar(o.erro, b, 'Bloqueio de segurança. Pare e escolha a conduta segura.') : calculo())));
  }

  function calculo() {
    retorno.textContent = '';
    const textoDica = el('p', { class: 'aviso', hidden: true }, missao.dica);
    passo.replaceChildren(el('h3', {}, 'Passo 2 de 2: cálculo'), el('p', {}, q.enunciado),
      alternativas(q.opcoes.map((o) => ({ ...o, texto: `${o.texto} ${q.unidade}` })), (o, b) => (o.erro ? errar(o.erro, b, 'Ainda não. Revise o raciocínio e tente de novo.') : fim())),
      el('button', { type: 'button', class: 'btn', onclick: () => { dica = true; textoDica.hidden = false; } }, 'Ver dica'), textoDica);
  }

  function fim() {
    retorno.textContent = '';
    const resultado = erros.length ? 'R' : dica ? 'D' : 'A';
    const nonce = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstvwxyz23456789'[aleatorio(30)]).join('');
    const linha = emitir({ missao: missao.id, semente, resultado, erros, nonce });
    const acoes = [
      el('button', { type: 'button', class: 'btn pri', onclick: (e) => copiar(e.currentTarget, linha) }, 'Copiar recibo'),
      el('button', { type: 'button', class: 'btn', onclick: () => jogar(missao, catalogo, opts) }, 'Jogar outra variação')
    ];
    if (opts.trilha && opts.proxima) {
      acoes.push(el('button', { type: 'button', class: 'btn pri', onclick: () => opts.proxima() }, 'Próxima missão da trilha →'));
    }
    passo.replaceChildren(
      el('p', { class: 'tag ok' }, { A: 'Acerto autônomo', D: 'Acerto com dica', R: 'Concluída após revisão' }[resultado]),
      el('p', {}, el('strong', {}, 'Para discutir em dupla: '), missao.perguntaPares),
      el('p', {}, 'Seu recibo (copie a linha inteira):'), el('p', { class: 'recibo' }, linha),
      el('div', { class: 'row' }, ...acoes));
  }

  seguranca();
  painel.focus();
}

function painelRadar(missoes, taxonomia) {
  const r = radar($('recibos').value);
  const linhas = Object.entries(r.erros).sort((a, b) => b[1] - a[1]);
  const perguntas = Object.keys(r.missoes).map((id) => missoes.find((m) => m.id === id)).filter(Boolean);
  $('painel').replaceChildren(
    el('p', {}, `${r.validos} recibo(s) válido(s) · ${r.autonomo} autônomo(s) · ${r.comDica} com dica · ${r.aposErro} após erro · ${r.invalidos} inválido(s) · ${r.repetidos} repetido(s)`),
    linhas.length ? el('div', { class: 'tabela' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Erro'), el('th', {}, 'Dimensão'), el('th', {}, 'Vezes'))),
      el('tbody', {}, linhas.map(([c, n]) => el('tr', {}, el('td', {}, c.replace('.', ' · ').replaceAll('_', ' ')), el('td', {}, taxonomia[c.split('.')[0]] || '—'), el('td', {}, n)))))) : el('p', {}, 'Nenhum erro registrado.'),
    el('h3', {}, 'Perguntas para as duplas'), el('ul', {}, perguntas.map((m) => el('li', {}, m.perguntaPares))));
}

function renderTrilhas(trilhas, missoes, catalogo, sementeInput) {
  const cont = $('trilhas-gm');
  if (!cont) return;
  const iniciarTrilha = (trilha, idx = 0) => {
    const idMissao = trilha.missoes[idx];
    const m = missoes.find((x) => x.id === idMissao);
    if (!m) return;
    const rawSeed = sementeInput && sementeInput.value ? Number(sementeInput.value) : null;
    const sementeFixa = rawSeed && rawSeed >= 1 && rawSeed <= SEMENTES ? rawSeed : trilha.semente_padrao;
    jogar(m, catalogo, {
      trilha,
      indice: idx,
      sementeFixa,
      proxima: idx + 1 < trilha.missoes.length ? () => iniciarTrilha(trilha, idx + 1) : null
    });
  };

  cont.replaceChildren(...trilhas.map((t) => el('article', { class: 'card' },
    el('span', { class: 'tag' }, `${t.curso} · ${t.missoes.length} missões`),
    el('h3', {}, t.titulo),
    el('p', { class: 'muted' }, t.descricao),
    el('p', { class: 'muted' }, `Sequência: ${t.missoes.join(' → ')}`),
    el('div', { class: 'row' },
      el('button', { type: 'button', class: 'btn pri', onclick: () => iniciarTrilha(t, 0) }, 'Iniciar trilha'),
      t.link_estudo ? el('a', { class: 'btn', href: t.link_estudo }, t.link_label || 'Material de apoio') : null
    )
  )));
}

try {
  if (await iniciar('gridmaster')) {
    const banco = await dados('data/gridmaster-missions.json');
    let trilhasInfo = { trilhas: [] };
    try { trilhasInfo = await dados('data/gridmaster-trilhas.json'); } catch {}

    const pedido = new URLSearchParams(location.search).get('cartucho');
    let ativo = Object.hasOwn(banco.cartuchos, pedido) ? pedido : 'todos';
    if (pedido && ativo === 'todos') $('estado').textContent = 'Cartucho não encontrado. Mostrando todas as missões.';

    const secaoMissoes = $('missoes');
    if (trilhasInfo.trilhas && trilhasInfo.trilhas.length && secaoMissoes) {
      const seedInput = el('input', { type: 'number', min: 1, max: SEMENTES, placeholder: 'Semente fixa opcional (ex.: 1042)', style: 'max-width:260px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;' });
      const bloco = el('section', { style: 'margin:18px 0 26px;' },
        el('div', { class: 'row', style: 'align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;' },
          el('h2', { style: 'margin:0;' }, 'Trilhas de Sementes (Sequências)'),
          seedInput
        ),
        el('div', { id: 'trilhas-gm', class: 'grid' })
      );
      secaoMissoes.parentNode.insertBefore(bloco, $('filtros'));
      renderTrilhas(trilhasInfo.trilhas, banco.missoes, banco.cartuchos, seedInput);
    }

    const desenhar = () => {
      $('filtros').replaceChildren(...Object.entries({ todos: 'Todos', ...banco.cartuchos }).map(([k, nome]) =>
        el('button', { type: 'button', class: 'btn', 'aria-pressed': String(k === ativo), onclick: () => { ativo = k; desenhar(); } }, nome)));
      $('missoes').replaceChildren(...banco.missoes.filter((m) => ativo === 'todos' || m.cartucho === ativo).map((m) => el('article', { class: 'card' },
        el('span', { class: 'tag' }, m.id), el('h3', {}, m.titulo), el('p', { class: 'muted' }, banco.cartuchos[m.cartucho]),
        m.status === 'publicada' ? null : el('p', { class: 'tag warn' }, 'Rascunho: aguarda revisão docente'),
        el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn pri', 'aria-label': `Começar ${m.titulo}`, onclick: () => jogar(m, banco.cartuchos) }, 'Começar')))));
    };
    desenhar();
    montarSimulador($('form-solar'), $('resultado-solar'));
    $('analisar').addEventListener('click', () => painelRadar(banco.missoes, banco.taxonomia));
    glossar(document.querySelector('main'));
  }
} catch (e) { falha(e); }
