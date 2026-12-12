# Aprendizado

<img src="assets/space/lumi.svg" alt="Lumi, a raposa astronauta" align="right" width="145">

Jogos de matemática, alfabetização, cores e geografia em uma PWA em português. Funciona no navegador, sem conta, servidor de aplicação ou serviços externos para gerar atividades.

Na primeira partida, toque em **Começar missão**. A Lumi propõe cinco desafios curtos. A criança pode contar, testar uma ideia, desfazer uma jogada e ouvir o enunciado no próprio ritmo.

## Matemática

| Aventura | O que fazer | O que muda com a prática |
| --- | --- | --- |
| Caça às estrelas | Marcar cada estrela uma vez e escolher o total | Quadros de 5, 10 e 20 casas |
| Complete o céu | Colocar as estrelas que faltam | Compor 5, depois 10 e quantidades até 20 |
| Salto lunar | Mover o foguete pela reta e pousar no resultado | Avançar, voltar e fazer saltos maiores |
| Código secreto | Descobrir a figura que falta | Repetições AB, AAB e ABC, inclusive com lacunas internas |
| Diário de bordo | Resolver histórias sobre robôs | Juntar, tirar e contar grupos iguais, com ilustrações de apoio |
| Carga espacial | Entregar estrelas às naves em partes iguais | De 2 a 5 naves, com opção de desfazer ou recomeçar |

Em **Matemática**, também é possível escolher uma aventura específica ou ir direto ao **Treino livre**. O treino mantém 30 níveis de soma, subtração, multiplicação e divisão. A operação e o nível permanecem fixos. Um acerto soma um ponto e um erro desconta dois, com piso em zero. Use **Ver dica** para visualizar agrupamentos ou uma estratégia de cálculo. Após um erro, **Outra conta** permite avançar quando a criança terminar de conferir a explicação.

## Como acompanhar

- O botão do perfil na tela inicial abre **Família**. Lua, Sol e Cometa têm históricos independentes nas seis aventuras. O treino livre e os placares dos outros jogos continuam separados.
- **Sem ajuda** conta soluções de primeira sem pedir dica. Usar a voz ou manipular as peças faz parte do jogo. Uma dica ou uma tentativa incorreta marca a resolução como **Com apoio**. Sair sem resolver não conta como resposta.
- Cada resolução dá uma estrela, inclusive com ajuda. A cada cinco, um dos oito planetas da Lumi aparece na coleção. Toque no contador de estrelas para escolher um planeta para a tela inicial. Não há limite de tempo nem perda de estrelas por ficar dias sem jogar.
- A missão diária conta até cinco resoluções, inclusive nas aventuras específicas. Ao reabrir no mesmo dia, a missão retoma a quantidade concluída e sorteia o próximo desafio. Rodadas extras de cinco ficam disponíveis.
- O botão de som controla efeitos e incentivos. **Ouvir** usa a voz em português do navegador quando a síntese está disponível. O funcionamento da voz offline depende do aparelho. As animações respeitam a preferência de redução de movimento do sistema.

### Como a sequência é escolhida

Cada habilidade tem três faixas. O jogo sobe uma faixa após pelo menos três acertos independentes entre as quatro resoluções mais recentes da faixa, com a última independente. Duas resoluções seguidas com apoio fazem o jogo recuar uma faixa. A janela reinicia quando a faixa muda.

A missão prioriza revisões, intercala habilidades e reserva espaço para atividades inéditas. Uma habilidade que exigiu ajuda pode voltar após duas outras resoluções. A revisão entre dias usa intervalos de 1, 3, 7 e 14 dias. Apoio ou mudança de faixa trazem a próxima revisão para o dia seguinte. Os intervalos indicam prioridade quando a criança voltar a jogar. O aplicativo não envia lembretes.

Esses critérios são escolhas de projeto ajustáveis. O painel descreve o que foi observado no jogo e não fornece uma avaliação escolar. Os perfis e seus totais ficam no armazenamento local do navegador. Limpar os dados do site apaga o histórico. Não há sincronização entre aparelhos.

## Executar e testar

Sirva a pasta por HTTP para que o navegador carregue os módulos ES. Uma opção com Python 3 é executar o comando abaixo e abrir [localhost:3000](http://localhost:3000).

```sh
python -m http.server 3000
```

Para a instalação da PWA use HTTPS ou localhost. Aguarde a primeira instalação online, incluindo o cache sequencial das 193 bandeiras. Quando houver nova versão disponível, toque em **Atualizar aplicativo** na tela inicial.

Com Node.js 20 ou superior, execute os testes e a validação sem instalar pacotes.

```sh
npm test
npm run build
```

O projeto usa JavaScript nativo. `modules/adventureLogic.js` contém as regras e os geradores das aventuras. `modules/adventure.js` implementa as interações e a persistência. `modules/mathLogic.js` e `modules/math.js` cuidam do treino livre. O comando de build valida os arquivos estáticos, sem gerar um pacote. Consulte [AGENTS.md](AGENTS.md) para as convenções de manutenção.

## Referências de projeto

- [Referencial Curricular do Paraná, Matemática do 1º ano](https://www.referencialcurriculardoparana.pr.gov.br/Matematica-1o-Ano) para contagem, estratégias de adição, padrões e reta numérica.
- [Teaching Math to Young Children, IES/WWC](https://ies.ed.gov/ncee/wwc/PracticeGuide/18) para progressão e acompanhamento das habilidades.
- [Assisting Students Struggling with Mathematics, IES/WWC](https://ies.ed.gov/ncee/wwc/PracticeGuide/26) e [Education Endowment Foundation](https://educationendowmentfoundation.org.uk/early-years/maths/use-manipulatives-and-representations-to-develop-understanding/) para representações, reta numérica e problemas.
- [Organizing Instruction and Study to Improve Student Learning, IES/WWC](https://ies.ed.gov/ncee/wwc/PracticeGuide/1) para a retomada espaçada de conteúdos.
- [Li, Hew e Du, 2024](https://doi.org/10.1007/s11423-023-10337-7) para a distinção entre motivação, autonomia e competência na gamificação.

## Créditos

A fonte Nunito está incluída em um subconjunto local sob a [SIL Open Font License](assets/space/OFL.txt). Consulte também a [origem das bandeiras](assets/flags/SOURCE.md) e a [licença do atlas](assets/maps/CC-BY-4.0.md).
