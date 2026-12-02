# Orçamento (GitHub Pages + Google Sheets + Apps Script)
Seus dados ficam só na SUA planilha. O repositório contém apenas código (pode ser público, necessário p/ Pages gratuito).

## Instalação (≈10 min)
1. **Planilha**: crie uma planilha no Google Sheets → *Extensões → Apps Script* → cole `apps-script/Code.gs` → execute `setup()` (autorize) → *Ver → Registros* e copie o **TOKEN**.
2. **Implantar**: *Implantar → Nova implantação → App da Web* · Executar como: **Eu** · Acesso: **Qualquer pessoa** → copie a URL `/exec`. (Sem o token, ninguém lê/escreve nada.)
3. **GitHub**: crie um repositório, envie `index.html`, `sw.js`, `manifest.webmanifest`, `icons/` → *Settings → Pages → Deploy from branch (main)*.
4. **Celular**: abra a URL do Pages → ⚙ → cole URL `/exec` + token → *Adicionar à tela inicial*.
5. **Histórico do cartão** (opcional): em `Lançamentos`, *Arquivo → Importar → `migracao/historico_cartao.csv` → Anexar*. Categorias foram atribuídas por palavra-chave: revise "Outros".
6. Preencha metas na aba `Categorias` e sua renda recorrente em `E1`.

## Regras do modelo
- Cartão é **meio de pagamento**, não categoria. Nunca lance "fatura total" + gastos detalhados (era a dupla contagem Buffer × fatura).
- Buffers viram **Meta mensal** (Categorias). Parcelados geram uma linha por mês futuro automaticamente.
- Offline: lançamentos ficam na fila do aparelho e sincronizam depois (IDs evitam duplicar).
## Fora desta versão
Aba de Patrimônio/Contas, Empréstimos e Receitas detalhadas (continuam na planilha antiga por enquanto).
