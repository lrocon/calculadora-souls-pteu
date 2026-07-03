# Calculadora de Árvore de Souls — Priston Tale EU

Planejador do Soul System (Fusion) do Priston Tale EU. Site estático, sem build.

## Rodar localmente
Precisa de um servidor estático (os dados carregam via `fetch`):

```bash
npx serve .
# ou
vercel dev
```
Abrir `index.html` direto no navegador (file://) NÃO funciona por causa do fetch.

## Deploy no Vercel
- Framework preset: **Other** (site estático, sem build).
- Build command: (vazio) · Output directory: `.`
- Ou: `vercel` na raiz do projeto.

## Estrutura
```
index.html          markup
styles.css          estilos
app.js              lógica (carrega data/*.json via fetch)
data/souls.json     121 souls (nome, raridade, stats lv1/2/3, drop)
data/nodes.json     36 nodes (posição, categoria, raridade)
data/frames.json    molduras por raridade/categoria -> caminho
assets/frames       molduras dos nodes (PNG)
assets/souls        imagens das souls (PNG)
```

## Fórmula (extraída do jogo)
`valor = base × (M×(L−1)+100)/100 ÷ (1+(L−1)/21)` — M pela raridade do node (Comum 18 · Raro 26 · Lendário 34).
Custo por nível: Comum 1 · Raro 2 · Lendário 3. Limite de pontos = Fusion Level + 16.

## Aviso
Imagens de souls/molduras são assets do jogo Priston Tale. Uso comunitário.
