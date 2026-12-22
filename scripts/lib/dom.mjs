/**
 * Leitura de HTML para os scripts de verificação, sobre o parse5.
 *
 * Substitui o cheerio (incompatível com o domutils corrigido das
 * vulnerabilidades de dezembro de 2026) com a superfície mínima que os
 * scripts usam: seletores simples, descendente, lista por vírgula,
 * [attr], [attr="valor"], [attr^="valor"], .classe e :not([attr]).
 */
import { parse } from 'parse5';

const ehElemento = (no) => Boolean(no && no.tagName);
const filhos = (no) => no.childNodes ?? [];

function* descendentes(no) {
  for (const filho of filhos(no)) {
    if (ehElemento(filho)) yield filho;
    yield* descendentes(filho);
  }
}

function textoDe(no) {
  if (no.nodeName === '#text') return no.value ?? '';
  return filhos(no).map(textoDe).join('');
}

function atributo(el, nome) {
  const achado = (el.attrs ?? []).find((attr) => attr.name === nome);
  return achado ? achado.value : undefined;
}

function dividirFora(texto, separador) {
  const partes = [];
  let atual = '';
  let colchetes = 0;
  let aspas = null;
  for (const ch of texto) {
    if (aspas) {
      atual += ch;
      if (ch === aspas) aspas = null;
      continue;
    }
    if (ch === '"' || ch === "'") aspas = ch;
    else if (ch === '[') colchetes += 1;
    else if (ch === ']') colchetes -= 1;
    if (ch === separador && colchetes === 0) {
      if (atual.trim()) partes.push(atual.trim());
      atual = '';
    } else {
      atual += ch;
    }
  }
  if (atual.trim()) partes.push(atual.trim());
  return partes;
}

function casaSimples(el, simples) {
  let resto = simples.trim();
  const naoHas = /:not\(:has\(([a-zA-Z][\w-]*)\)\)$/.exec(resto);
  if (naoHas) {
    if ([...descendentes(el)].some((d) => d.tagName === naoHas[1].toLowerCase())) return false;
    resto = resto.slice(0, naoHas.index);
  }
  const has = /:has\(([a-zA-Z][\w-]*)\)$/.exec(resto);
  if (has) {
    if (![...descendentes(el)].some((d) => d.tagName === has[1].toLowerCase())) return false;
    resto = resto.slice(0, has.index);
  }
  const nao = /:not\(\[([^\]]+)\]\)$/.exec(resto);
  if (nao) {
    if (atributo(el, nao[1]) !== undefined) return false;
    resto = resto.slice(0, nao.index);
  }
  const tag = /^([a-zA-Z][\w-]*|\*)/.exec(resto);
  if (tag) {
    if (tag[1] !== '*' && el.tagName !== tag[1].toLowerCase()) return false;
    resto = resto.slice(tag[1].length);
  }
  while (resto.length > 0) {
    if (resto.startsWith('.')) {
      const classe = /^\.([\w-]+)/.exec(resto);
      if (!classe) return false;
      const classes = (atributo(el, 'class') ?? '').split(/\s+/);
      if (!classes.includes(classe[1])) return false;
      resto = resto.slice(classe[0].length);
    } else if (resto.startsWith('[')) {
      const fim = resto.indexOf(']');
      if (fim < 0) return false;
      const dentro = resto.slice(1, fim);
      const igual = /^([\w-]+)(\^?=|\*=)"([^"]*)"$/.exec(dentro) ?? /^([\w-]+)(\^?=|\*=)'([^']*)'$/.exec(dentro);
      if (igual) {
        const valor = atributo(el, igual[1]);
        if (valor === undefined) return false;
        if (igual[2] === '^=' ? !valor.startsWith(igual[3]) : igual[2] === '*=' ? !valor.includes(igual[3]) : valor !== igual[3]) return false;
      } else if (atributo(el, dentro) === undefined) {
        return false;
      }
      resto = resto.slice(fim + 1);
    } else {
      return false;
    }
  }
  return true;
}

function consultar(raizes, seletor) {
  const achados = [];
  const vistos = new Set();
  for (const alternativa of dividirFora(seletor, ',')) {
    const passos = dividirFora(alternativa, ' ');
    let atuais = raizes;
    for (const passo of passos) {
      const proximos = [];
      for (const raiz of atuais) {
        for (const el of descendentes(raiz)) {
          if (casaSimples(el, passo) && !proximos.includes(el)) proximos.push(el);
        }
      }
      atuais = proximos;
    }
    for (const el of atuais) {
      if (!vistos.has(el)) {
        vistos.add(el);
        achados.push(el);
      }
    }
  }
  return achados;
}

class Colecao {
  constructor(elementos, raiz) {
    this.elementos = elementos;
    this.raiz = raiz;
  }
  get length() {
    return this.elementos.length;
  }
  first() {
    return new Colecao(this.elementos.slice(0, 1), this.raiz);
  }
  text() {
    return this.elementos.map(textoDe).join('');
  }
  attr(nome) {
    return this.elementos.length ? atributo(this.elementos[0], nome) : undefined;
  }
  map(fn) {
    const valores = this.elementos.map((el, i) => fn(i, el));
    return { get: () => valores };
  }
  filter(fn) {
    return new Colecao(this.elementos.filter((el, i) => fn(i, el)), this.raiz);
  }
  each(fn) {
    this.elementos.forEach((el, i) => fn(i, el));
    return this;
  }
  find(seletor) {
    return new Colecao(consultar(this.elementos, seletor), this.raiz);
  }
  closest(seletor) {
    const achados = [];
    for (const el of this.elementos) {
      let atual = el;
      while (atual && ehElemento(atual)) {
        if (casaSimples(atual, seletor)) {
          achados.push(atual);
          break;
        }
        atual = atual.parentNode;
      }
    }
    return new Colecao(achados, this.raiz);
  }
  clone() {
    const clonar = (no, pai) => {
      const copia = { ...no, parentNode: pai };
      if (no.attrs) copia.attrs = no.attrs.map((attr) => ({ ...attr }));
      if (no.childNodes) copia.childNodes = no.childNodes.map((filho) => clonar(filho, copia));
      return copia;
    };
    return new Colecao(this.elementos.map((el) => clonar(el, null)), this.raiz);
  }
  remove() {
    for (const el of this.elementos) {
      const pai = el.parentNode;
      if (pai) pai.childNodes = filhos(pai).filter((filho) => filho !== el);
    }
    return this;
  }
  replaceWith(texto) {
    for (const el of this.elementos) {
      const pai = el.parentNode;
      if (!pai) continue;
      const indice = filhos(pai).indexOf(el);
      pai.childNodes.splice(indice, 1, { nodeName: '#text', value: String(texto), parentNode: pai });
    }
    return this;
  }
  prepend(texto) {
    for (const el of this.elementos) {
      el.childNodes = [{ nodeName: '#text', value: String(texto), parentNode: el }, ...filhos(el)];
    }
    return this;
  }
  append(texto) {
    for (const el of this.elementos) {
      el.childNodes = [...filhos(el), { nodeName: '#text', value: String(texto), parentNode: el }];
    }
    return this;
  }
}

export function load(html) {
  const documento = parse(String(html));
  const $ = (alvo) => {
    if (typeof alvo === 'string') return new Colecao(consultar([documento], alvo), documento);
    if (alvo && typeof alvo === 'object') return new Colecao([alvo], documento);
    return new Colecao([], documento);
  };
  return $;
}

export default { load };
