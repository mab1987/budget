# Finanças

Aplicativo pessoal de gastos, contas, saldos e empréstimos. Este repositório tem só as telas e o código do servidor. Os dados ficam numa planilha privada do Google.

| Parte | Onde roda |
|---|---|
| `index.html`, `js/`, `css/`, `fonts/`, `sw.js` | GitHub Pages |
| `apps-script/` | Apps Script preso à planilha |
| Dados e senha | Planilha do Google, privada |

**Nunca envie planilhas (`.xlsx`, `.csv`) nem senhas para cá.**

## Senha
- A aba `acesso` da planilha guarda o usuário (A2) e a senha (B2).
- Texto comum em B2 é uma senha **provisória**: ela não abre os dados, só permite criar a senha definitiva.
- A senha definitiva fica como um resumo irreversível (PBKDF2, com sal e um segredo guardado fora da planilha). Ninguém consegue lê-la de volta.
- **Para resetar:** digite uma nova senha provisória em B2, com 8 caracteres ou mais, e entre no aplicativo. Isso encerra as sessões abertas e zera o bloqueio por tentativas.
- Depois de cinco erros seguidos, o servidor exige espera de 1 minuto, que cresce até 1 hora.

## Instalar no celular, sem Play Store
- **Android:** abra o site no Chrome e toque em **Instalar no celular**.
- **iPhone:** abra no Safari, **Compartilhar > Adicionar à Tela de Início**.

## Mudar o servidor
1. Na planilha, **Extensões > Apps Script**, atualize o `Code.gs`.
2. Rode `verificarInstalacao`. O registro precisa terminar com "Tudo certo."
3. **Implantar > Gerenciar implantações > Editar > Nova versão.** A URL continua a mesma.

Para cortar o acesso na hora: **Implantar > Gerenciar implantações > Arquivar**.

## Cuidados
- Não compartilhe a planilha: quem a edita pode resetar a senha.
- Não renomeie as abas nem mude a primeira linha delas.
- Itens excluídos só recebem uma marca na coluna `excluido`. Apague a marca para recuperar.
