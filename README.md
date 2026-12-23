# Redmine Enhancer

Redmine Enhancer é um userscript que melhora a página **Minha página** do Redmine, reunindo prioridade, status e data de início das suas tarefas em uma única tabela, mais fácil de ler e de ordenar.

## O que é um userscript?

Um userscript é um pequeno script que roda no navegador e modifica uma página, com a ajuda de uma extensão como o Tampermonkey. Nada é instalado no servidor do Redmine: as mudanças aparecem apenas para quem usa o script.

## Qual é o objetivo deste projeto?

O objetivo do Redmine Enhancer é mostrar o que importa sobre cada tarefa sem precisar abrir uma por uma. Com cores diferentes para cada status e ordenação por coluna, fica mais simples entender o que está em andamento, o que está aguardando e o que deve vir primeiro.

## Funcionalidades

- **Novas colunas** - Veja prioridade, status e data de início direto na lista de tarefas.
- **Status coloridos** - Identifique cada etapa do fluxo pela cor.
- **Títulos completos** - Leia o título inteiro da tarefa, sem cortes.
- **Ordenação por coluna** - Clique no cabeçalho para ordenar por número, prioridade, status ou data de início.
- **Ordenação salva** - A última ordenação escolhida é mantida ao recarregar a página ou reabrir o navegador.
- **Cache de dados** - Os dados das tarefas ficam guardados por 10 minutos na aba, para a página carregar mais rápido.
- **Botão Atualizar** - Busque os dados mais recentes a qualquer momento, ignorando o cache.

As melhorias são aplicadas ao primeiro bloco de tarefas da página.

Os dados das tarefas são lidos com a sua própria sessão do Redmine e ficam apenas no seu navegador. O script não altera tarefas nem envia informações para outros serviços.

---

