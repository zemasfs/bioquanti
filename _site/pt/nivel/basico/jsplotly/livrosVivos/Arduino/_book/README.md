# ArdBook — versão inicial Quarto

Baseada no projeto Quarto do Livro Vivo de Biologia enviado como referência. Preservados `book.css`, sete ícones da trilha, e `reference-doc.docx`.

## Construção

```bash
quarto render --to html
quarto render --to docx
quarto render --to pdf
```

A saída será criada em `_book/`. A exportação PDF requer uma distribuição TeX instalada (`quarto install tinytex`, se necessário).

O modelo original usa DOCX como saída; a opção PDF foi acrescentada ao projeto, mas não foi testada neste ambiente.

## Conteúdo

15 capítulos iniciais são **estruturas editoriais**, e não códigos de sensores validados. Scripts, esquemas e dados devem ser importados ou desenvolvidos caso a caso. O arquivo `apps/JSPlotly2q_padrao.html` foi preservado somente como referência da plataforma, e não representa um dos quinze painéis experimentais.

A configuração está em `_quarto.yml`. Edite os arquivos `.qmd` com VSCode/Quarto. O CSS mantém as cinco cores originais. Os ícones arbóreos são provisórios e podem ser trocados mais tarde sem alterar os capítulos.
